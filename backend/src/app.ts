import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import healthRoutes from './modules/health/health.routes';
import authRoutes from './modules/auth/auth.routes';
import categoriesRoutes from './modules/categories/categories.routes';
import templatesRoutes from './modules/measurements/templates.routes';
import customerMeasurementsRoutes from './modules/measurements/customer-measurements.routes';
import designsRoutes from './modules/designs/designs.routes';
import catalogImportRoutes from './modules/catalog-import/catalog-import.routes';
import addressesRoutes from './modules/customers/addresses.routes';
import ordersRoutes from './modules/orders/orders.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import deliveryRoutes from './modules/delivery/delivery.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import stitchingRoutes from './modules/stitching/stitching.routes';
import invoicesRoutes from './modules/invoices/invoices.routes';
import expensesRoutes from './modules/expenses/expenses.routes';
import reportsRoutes from './modules/reports/reports.routes';
import marketingRoutes from './modules/marketing/marketing.routes';
import { errorHandler } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimiter';
import { sanitizePayload, noStoreSensitive, blockSensitiveStaticPaths } from './middleware/security';

export function createApp(): Application {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // 1. Security Middleware
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      frameguard: { action: 'deny' },
      noSniff: true,
    })
  );

  // 2. Cross-Origin Resource Sharing
  const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
  ];
  const isProd = process.env.NODE_ENV === 'production';
  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (!isProd && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
        ) {
          callback(null, true);
        } else {
          callback(new Error('CORS policy: Origin not allowed'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // 3. Request Logging
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // 4. Body Parsers & Payload Sanitization
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(sanitizePayload);

  // 5. Protected Static Files (Images only; invoices/cutting slips/JSON config blocked here)
  const backendUploadsPath = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.resolve(__dirname, '../uploads');
  const rootUploadsPath = path.resolve(__dirname, '../../uploads');
  const staticOptions = {
    dotfiles: 'deny' as const,
    index: false,
    setHeaders: (res: express.Response) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  };
  app.use('/uploads', blockSensitiveStaticPaths);
  app.use('/uploads', express.static(backendUploadsPath, staticOptions));
  app.use('/uploads', express.static(rootUploadsPath, staticOptions));

  // 6. Base API v1 Routes with Rate Limiting & No-Cache for Sensitive Endpoints
  const apiRouter = express.Router();
  apiRouter.use(apiLimiter);
  apiRouter.use(noStoreSensitive);
  apiRouter.use('/', healthRoutes);
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/categories', categoriesRoutes);
  apiRouter.use('/measurement-templates', templatesRoutes);
  apiRouter.use('/measurements', customerMeasurementsRoutes);
  apiRouter.use('/customer-measurements', customerMeasurementsRoutes);
  apiRouter.use('/designs', designsRoutes);
  apiRouter.use('/catalog-import', catalogImportRoutes);
  apiRouter.use('/addresses', addressesRoutes);
  apiRouter.use('/orders', ordersRoutes);
  apiRouter.use('/payments', paymentsRoutes);
  apiRouter.use('/delivery', deliveryRoutes);
  apiRouter.use('/inventory', inventoryRoutes);
  apiRouter.use('/stitching', stitchingRoutes);
  apiRouter.use('/invoices', invoicesRoutes);
  apiRouter.use('/expenses', expensesRoutes);
  apiRouter.use('/reports', reportsRoutes);
  apiRouter.use('/marketing', marketingRoutes);

  app.use('/api/v1', apiRouter);

  // 7. Root redirect / welcome
  app.get('/', (req: Request, res: Response) => {
    res.json({
      message: 'Tailor Shop Management System (TSMS) Backend API',
      health: '/api/v1/health',
      ready: '/api/v1/ready',
    });
  });

  // 8. 404 Route Handler
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // 9. Centralized Error Handler
  app.use(errorHandler);

  return app;
}

export default createApp;
