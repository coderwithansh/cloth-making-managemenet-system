import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('Phase 4: CSV & Excel Bulk Catalog Import Workflow', () => {
  let adminToken = '';
  let customerToken = '';
  let validImportId = '';
  let mixedImportId = '';

  beforeAll(async () => {
    // 1. Admin login
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@tailorshop.com';
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'AdminSecurePass@2026!';
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    adminToken = adminRes.body.data.token;

    // 2. Customer login
    const custRes = await request(app).post('/api/v1/auth/register').send({
      email: `import_cust_${Date.now()}@example.com`,
      password: 'CustomerPass123!',
      firstName: 'Import',
      lastName: 'Customer',
    });
    customerToken = custRes.body.data.token;
  });

  describe('1. Template Downloads', () => {
    it('should download a valid CSV template with correct headers', async () => {
      const res = await request(app).get('/api/v1/catalog-import/template/csv');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('tsms-catalog-import-template.csv');
      expect(res.text).toContain('name,sku,category,subcategory');
    });

    it('should download a valid XLSX template', async () => {
      const res = await request(app).get('/api/v1/catalog-import/template/xlsx');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
      expect(res.headers['content-disposition']).toContain('tsms-catalog-import-template.xlsx');
    });
  });

  describe('2. Access Control', () => {
    it('should block non-admin users from uploading imports (403 Forbidden)', async () => {
      const csvContent =
        'name,sku,category,subcategory,description,stitchingPrice,estimatedDays,imageUrl\n' +
        'Test Garment,TEST-001,Suit,Straight Suit,,1200,3,';

      const res = await request(app)
        .post('/api/v1/catalog-import/preview')
        .set('Authorization', `Bearer ${customerToken}`)
        .attach('file', Buffer.from(csvContent, 'utf-8'), 'catalog.csv');

      expect(res.status).toBe(403);
    });
  });

  describe('3. Multi-Stage Import Preview & Validation', () => {
    it('should preview a 100% valid CSV and map categories accurately', async () => {
      const uniqueSuffix = Date.now();
      const csvContent =
        'name,sku,category,subcategory,description,stitchingPrice,estimatedDays,imageUrl\n' +
        `Silk Straight Suit,SUIT-VAL-${uniqueSuffix}-A,Suit,Straight Suit,Fine woven chanderi suit,1450.00,4,https://example.com/suit.jpg\n` +
        `Bridal Heavy Blouse,BLOUSE-VAL-${uniqueSuffix}-B,Blouse,Bridal Blouse,Zardozi and crystal work,2200.00,5,`;

      const res = await request(app)
        .post('/api/v1/catalog-import/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(csvContent, 'utf-8'), 'valid_catalog.csv');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalRows).toBe(2);
      expect(res.body.data.validRowsCount).toBe(2);
      expect(res.body.data.invalidRowsCount).toBe(0);
      expect(res.body.data.isFullyValid).toBe(true);

      validImportId = res.body.data.importId;
    });

    it('should catch row-level errors: invalid category, negative price, duplicate SKU in file', async () => {
      const dupSku = `DUP-SKU-${Date.now()}`;
      const mixedCsv =
        'name,sku,category,subcategory,description,stitchingPrice,estimatedDays,imageUrl\n' +
        `Valid Item 1,${dupSku},Suit,Straight Suit,Nice Kurti,1200,3,\n` +
        `Duplicate SKU Item,${dupSku},Suit,Straight Suit,Duplicate in file,1300,3,\n` +
        'Invalid Category Item,BAD-CAT-001,NonExistentCategory,Straight Suit,Bad Cat,1500,4,\n' +
        'Negative Price Item,NEG-PRC-001,Suit,Straight Suit,Negative Price,-500,3,\n' +
        'Mismatched Subcategory Item,MISMATCH-001,Blouse,Straight Suit,Suit sub under blouse,1100,2,';

      const res = await request(app)
        .post('/api/v1/catalog-import/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(mixedCsv, 'utf-8'), 'mixed_catalog.csv');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalRows).toBe(5);
      expect(res.body.data.validRowsCount).toBe(1); // Only the first row is valid
      expect(res.body.data.invalidRowsCount).toBe(4);
      expect(res.body.data.isFullyValid).toBe(false);

      // Verify row-level error diagnostics
      const invalidRows = res.body.data.rows.filter(
        (r: { status: string }) => r.status === 'INVALID'
      );
      expect(invalidRows.length).toBe(4);

      // Verify specific error messages
      const errorStrings = invalidRows.flatMap((r: { errors: string[] }) => r.errors);
      expect(errorStrings.some((e: string) => e.includes('Duplicate SKU'))).toBe(true);
      expect(errorStrings.some((e: string) => e.includes('does not exist'))).toBe(true);
      expect(errorStrings.some((e: string) => e.includes('cannot be negative'))).toBe(true);
      expect(errorStrings.some((e: string) => e.includes('does not belong to category'))).toBe(true);

      mixedImportId = res.body.data.importId;
    });
  });

  describe('4. Atomic Commit Modes', () => {
    it('should reject commit in all-or-nothing mode if any invalid rows exist (400)', async () => {
      const res = await request(app)
        .post('/api/v1/catalog-import/commit')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          importId: mixedImportId,
          mode: 'all-or-nothing',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('All-or-nothing import mode failed');
    });

    it('should successfully commit valid rows in partial mode while recording failed rows', async () => {
      const res = await request(app)
        .post('/api/v1/catalog-import/commit')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          importId: mixedImportId,
          mode: 'partial',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.mode).toBe('partial');
      expect(res.body.data.committedCount).toBe(1);
      expect(res.body.data.failedCount).toBe(4);
      expect(res.body.data.status).toBe('COMMITTED');
    });

    it('should commit 100% valid batch in all-or-nothing mode', async () => {
      const res = await request(app)
        .post('/api/v1/catalog-import/commit')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          importId: validImportId,
          mode: 'all-or-nothing',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.committedCount).toBe(2);
      expect(res.body.data.failedCount).toBe(0);
    });

    it('should prevent re-committing an already committed import batch (400)', async () => {
      const res = await request(app)
        .post('/api/v1/catalog-import/commit')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          importId: validImportId,
          mode: 'all-or-nothing',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('cannot be committed');
    });
  });

  describe('5. Import History & Error Reporting', () => {
    it('should list import history with pagination and row counts', async () => {
      const res = await request(app)
        .get('/api/v1/catalog-import/history')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.imports)).toBe(true);
      expect(res.body.data.imports.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.pagination).toBeDefined();
    });

    it('should return downloadable error report for the mixed import batch', async () => {
      const res = await request(app)
        .get(`/api/v1/catalog-import/${mixedImportId}/errors`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.failedRowsCount).toBe(4);
      expect(res.body.data.errors.length).toBe(4);
      expect(res.body.data.errors[0].errorDetails).toBeDefined();
    });
  });
});
