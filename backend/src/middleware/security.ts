import { Request, Response, NextFunction } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively sanitizes plain objects/arrays to prevent prototype pollution
 * and strips NUL bytes from string values.
 */
function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(/\0/g, '');
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (!FORBIDDEN_KEYS.has(key)) {
        clean[key] = sanitizeValue((value as Record<string, unknown>)[key]);
      }
    }
    return clean;
  }
  return value;
}

/**
 * Middleware: Sanitizes req.body, req.query, and req.params against prototype pollution and null-byte injection.
 */
export function sanitizePayload(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query) as Request['query'];
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params) as Request['params'];
  }
  next();
}

/**
 * Middleware: Prevents browser/proxy caching on authenticated or sensitive endpoints.
 */
export function noStoreSensitive(req: Request, res: Response, next: NextFunction) {
  const path = req.path.toLowerCase();
  if (
    path.startsWith('/auth') ||
    path.startsWith('/orders') ||
    path.startsWith('/payments') ||
    path.startsWith('/invoices') ||
    path.startsWith('/reports') ||
    path.startsWith('/expenses') ||
    path.startsWith('/measurements') ||
    path.startsWith('/customer-measurements')
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
}

/**
 * Middleware: Blocks unauthenticated static access to confidential PDFs (invoices, cutting slips),
 * JSON config files, spreadsheets, or path-traversal attempts under /uploads.
 */
export function blockSensitiveStaticPaths(req: Request, res: Response, next: NextFunction) {
  const reqPath = req.path.toLowerCase();
  if (
    reqPath.includes('..') ||
    reqPath.startsWith('/invoices') ||
    reqPath.startsWith('/cutting-slips') ||
    reqPath.endsWith('.json') ||
    reqPath.endsWith('.csv') ||
    reqPath.endsWith('.xlsx') ||
    reqPath.endsWith('.xls') ||
    reqPath.endsWith('.pdf')
  ) {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Use authenticated API endpoints to download protected documents.',
    });
  }
  next();
}
