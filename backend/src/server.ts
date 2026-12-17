import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app';
import { checkDatabaseConnection, prisma } from './config/prisma';

const PORT = process.env.PORT || 5002;

async function bootstrap() {
  const app = createApp();

  // Validate Database Connectivity before opening listener
  console.log('🔄 Checking database connection...');
  const dbHealth = await checkDatabaseConnection();
  if (dbHealth.connected) {
    console.log(`✅ PostgreSQL connected successfully (latency: ${dbHealth.latencyMs}ms)`);
  } else {
    console.warn(`⚠️ Warning: PostgreSQL connection failed (${dbHealth.error}). Retrying on requests...`);
  }

  const server = app.listen(PORT, () => {
    console.log('========================================================');
    console.log(`🧵 TSMS Backend API Server is running on port ${PORT}`);
    console.log(`📍 Liveness Probe:  http://localhost:${PORT}/api/v1/health`);
    console.log(`📍 Readiness Probe: http://localhost:${PORT}/api/v1/ready`);
    console.log(`⚙️  Environment:     ${process.env.NODE_ENV || 'development'}`);
    console.log('========================================================');
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Gracefully shutting down TSMS API server...`);
    server.close(async () => {
      await prisma.$disconnect();
      console.log('✅ PostgreSQL disconnected. Process exited cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('❌ Failed to start TSMS server:', err);
  process.exit(1);
});
