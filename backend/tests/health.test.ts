import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('Phase 1: Health & System Endpoints', () => {
  it('GET /api/v1/health should return 200 OK with HEALTHY status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('HEALTHY');
    expect(res.body.service).toContain('Tailor Shop Management System');
    expect(res.body.timestamp).toBeDefined();
  });

  it('GET /api/v1/ready should return 200 OK with database connection latency', async () => {
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('READY');
    expect(res.body.database.connected).toBe(true);
    expect(typeof res.body.database.latencyMs).toBe('number');
  });

  it('GET /api/v1/non-existent-route should return 404 Route Not Found', async () => {
    const res = await request(app).get('/api/v1/non-existent-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});
