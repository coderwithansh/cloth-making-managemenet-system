import { Request, Response } from 'express';
import { checkDatabaseConnection } from '../../config/prisma';

export async function getHealthStatus(req: Request, res: Response) {
  return res.status(200).json({
    success: true,
    service: 'Tailor Shop Management System (TSMS) API',
    status: 'HEALTHY',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
  });
}

export async function getReadinessStatus(req: Request, res: Response) {
  const dbHealth = await checkDatabaseConnection();

  if (!dbHealth.connected) {
    return res.status(503).json({
      success: false,
      service: 'Tailor Shop Management System (TSMS) API',
      status: 'NOT_READY',
      database: {
        connected: false,
        latencyMs: dbHealth.latencyMs,
        error: dbHealth.error,
      },
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    success: true,
    service: 'Tailor Shop Management System (TSMS) API',
    status: 'READY',
    database: {
      connected: true,
      latencyMs: dbHealth.latencyMs,
    },
    timestamp: new Date().toISOString(),
  });
}
