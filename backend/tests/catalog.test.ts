import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

describe('Phase 3: Hybrid Catalog, Templates & Design Management', () => {
  let adminToken = '';
  let customerToken = '';
  let testCategoryId = '';
  let testSubcategoryId = '';
  let blouseCategoryId = '';
  let blouseTemplateId = '';
  let createdDesignId = '';

  beforeAll(async () => {
    // 1. Get Admin Token
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const adminLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    adminToken = adminLoginRes.body.data.token;

    // 2. Register/Login a test customer
    const customerEmail = `customer_catalog_${Date.now()}@test.com`;
    const customerRes = await request(app).post('/api/v1/auth/register').send({
      email: customerEmail,
      password: 'CustomerPass123!',
      firstName: 'Catalog',
      lastName: 'Tester',
    });
    customerToken = customerRes.body.data.token;

    // 3. Find seeded Blouse category
    const blouse = await prisma.category.findUnique({
      where: { name: 'Blouse' },
      include: { subcategories: true, measurementTemplate: true },
    });
    if (blouse) {
      blouseCategoryId = blouse.id;
      blouseTemplateId = blouse.measurementTemplate?.id || '';
    }
  });

  describe('1. Category & Subcategory Management', () => {
    it('should list active categories for public users with subcategories', async () => {
      const res = await request(app).get('/api/v1/categories');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.categories)).toBe(true);
      expect(res.body.data.categories.length).toBeGreaterThanOrEqual(3);

      const categoryNames = res.body.data.categories.map((c: { name: string }) => c.name);
      expect(categoryNames).toContain('Suit');
      expect(categoryNames).toContain('Blouse');
      expect(categoryNames).toContain('Lacha / Lehenga');
    });

    it('should allow admin to create a new category', async () => {
      const uniqueName = `Indo-Western ${Date.now()}`;
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: uniqueName,
          description: 'Contemporary fusion silhouettes',
          displayOrder: 10,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.category.name).toBe(uniqueName);
      expect(res.body.data.category.slug).toBeDefined();

      testCategoryId = res.body.data.category.id;
    });

    it('should deny non-admin from creating a category (403)', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          name: 'Unauthorized Category',
        });

      expect(res.status).toBe(403);
    });

    it('should allow admin to create a subcategory under category', async () => {
      const res = await request(app)
        .post(`/api/v1/categories/${testCategoryId}/subcategories`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Drape Saree Gown',
          description: 'Modern pre-stitched drape gowns',
          displayOrder: 1,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.subcategory.name).toBe('Drape Saree Gown');
      expect(res.body.data.subcategory.categoryId).toBe(testCategoryId);

      testSubcategoryId = res.body.data.subcategory.id;
    });

    it('should reject duplicate subcategory name under the same category', async () => {
      const res = await request(app)
        .post(`/api/v1/categories/${testCategoryId}/subcategories`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Drape Saree Gown',
        });

      expect(res.status).toBe(409);
    });

    it('should allow admin to soft-deactivate a category', async () => {
      const res = await request(app)
        .delete(`/api/v1/categories/${testCategoryId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.category.isActive).toBe(false);

      // Public listing should not include the deactivated category
      const publicRes = await request(app).get('/api/v1/categories');
      const ids = publicRes.body.data.categories.map((c: { id: string }) => c.id);
      expect(ids).not.toContain(testCategoryId);
    });
  });

  describe('2. Predefined Measurement Templates', () => {
    it('should list all predefined templates with their fields', async () => {
      const res = await request(app).get('/api/v1/measurement-templates');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.templates)).toBe(true);
      expect(res.body.data.templates.length).toBeGreaterThanOrEqual(3);

      const blouseTpl = res.body.data.templates.find(
        (t: { category: { name: string } }) => t.category.name === 'Blouse'
      );
      expect(blouseTpl).toBeDefined();
      expect(blouseTpl.fields.length).toBe(7); // 7 seeded fields
    });

    it('should retrieve a specific template by categoryId query', async () => {
      const res = await request(app).get(
        `/api/v1/measurement-templates?categoryId=${blouseCategoryId}`
      );
      expect(res.status).toBe(200);
      expect(res.body.data.template.categoryId).toBe(blouseCategoryId);
      expect(res.body.data.template.fields.length).toBe(7);
    });

    it('should allow admin to add a new measurement field to a template', async () => {
      const res = await request(app)
        .post(`/api/v1/measurement-templates/${blouseTemplateId}/fields`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fieldKey: 'armhole_circumference',
          label: 'Armhole Circumference',
          isRequired: false,
          displayOrder: 8,
          helpText: 'Loop measuring tape around the armhole seam',
          minVal: 10,
          maxVal: 25,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.field.fieldKey).toBe('armhole_circumference');

      // Cleanup added field so subsequent tests remain pure
      await prisma.measurementField.delete({ where: { id: res.body.data.field.id } });
    });

    it('should reject duplicate fieldKey in the same template', async () => {
      const res = await request(app)
        .post(`/api/v1/measurement-templates/${blouseTemplateId}/fields`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fieldKey: 'bust', // Already exists in seeded Blouse template
          label: 'Duplicate Bust',
        });

      expect(res.status).toBe(409);
    });
  });

  describe('3. Design Management & Catalog Discovery', () => {
    let regularBlouseSubId = '';

    beforeAll(async () => {
      const regularBlouse = await prisma.subcategory.findFirst({
        where: { categoryId: blouseCategoryId, name: 'Regular Blouse' },
      });
      regularBlouseSubId = regularBlouse?.id || '';
    });

    it('should allow admin to create a design with SKU, price, and days', async () => {
      const uniqueSku = `BLOUSE-${Date.now()}`;
      const res = await request(app)
        .post('/api/v1/designs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Royal Raw Silk Embroidered Blouse',
          sku: uniqueSku,
          description: 'Handcrafted zardozi sleeve work with deep back cut',
          categoryId: blouseCategoryId,
          subcategoryId: regularBlouseSubId,
          stitchingPrice: 1250.0,
          estimatedDays: 4,
          isActive: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.design.sku).toBe(uniqueSku);
      expect(Number(res.body.data.design.stitchingPrice)).toBe(1250.0);
      expect(res.body.data.design.estimatedDays).toBe(4);

      createdDesignId = res.body.data.design.id;
    });

    it('should reject creating a design with a duplicate SKU (409 Conflict)', async () => {
      const existingDesign = await prisma.design.findUnique({
        where: { id: createdDesignId },
      });

      const res = await request(app)
        .post('/api/v1/designs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Another Blouse',
          sku: existingDesign?.sku,
          categoryId: blouseCategoryId,
          subcategoryId: regularBlouseSubId,
          stitchingPrice: 900.0,
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already exists');
    });

    it('should reject design creation if subcategory does not belong to category (400)', async () => {
      // Find a subcategory belonging to Suit
      const suitSubcategory = await prisma.subcategory.findFirst({
        where: { name: 'Straight Suit' },
      });

      const res = await request(app)
        .post('/api/v1/designs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Mismatched Category Design',
          sku: `MISMATCH-${Date.now()}`,
          categoryId: blouseCategoryId, // Blouse category
          subcategoryId: suitSubcategory?.id, // Suit subcategory!
          stitchingPrice: 500,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('does not belong to the selected category');
    });

    it('should allow public/customer to view active designs catalog with filters', async () => {
      const res = await request(app)
        .get('/api/v1/designs')
        .query({ search: 'Silk', categoryId: blouseCategoryId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.designs)).toBe(true);
      expect(res.body.data.pagination).toBeDefined();

      const found = res.body.data.designs.find((d: { id: string }) => d.id === createdDesignId);
      expect(found).toBeDefined();
    });

    it('should retrieve individual design details by ID', async () => {
      const res = await request(app).get(`/api/v1/designs/${createdDesignId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.design.id).toBe(createdDesignId);
      expect(res.body.data.design.category.name).toBe('Blouse');
      expect(res.body.data.design.subcategory.name).toBe('Regular Blouse');
    });

    it('should allow admin to update design stitching price and days', async () => {
      const res = await request(app)
        .patch(`/api/v1/designs/${createdDesignId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stitchingPrice: 1400.0,
          estimatedDays: 5,
        });

      expect(res.status).toBe(200);
      expect(Number(res.body.data.design.stitchingPrice)).toBe(1400.0);
      expect(res.body.data.design.estimatedDays).toBe(5);
    });

    it('should soft-deactivate design and hide from public catalog', async () => {
      const deactivateRes = await request(app)
        .delete(`/api/v1/designs/${createdDesignId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deactivateRes.status).toBe(200);
      expect(deactivateRes.body.data.design.isActive).toBe(false);

      // Customer should get 404 when querying deactivated design
      const publicRes = await request(app).get(`/api/v1/designs/${createdDesignId}`);
      expect(publicRes.status).toBe(404);
    });
  });
});
