import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app';
import { checkDatabaseConnection, prisma } from './config/prisma';

const PORT = process.env.PORT || 5002;

// Keep-alive function (Render free tier ke liye)
function startKeepAlive(): NodeJS.Timeout | null {
  const renderUrl = process.env.RENDER_URL?.replace(/\/$/, ''); // Trailing slash hata dega

  if (!renderUrl) {
    console.log('ℹ️  RENDER_URL not set. Keep-alive skipped (local mode).');
    return null;
  }

  // Render 15 min baad sleep hota hai, isliye 14 min best hai.
  // (Agar strictly 7 hours chahiye toh niche 14 * 60 * 1000 ki jagah 7 * 60 * 60 * 1000 kar dena)
  const INTERVAL = 14 * 60 * 1000;
  const healthUrl = `${renderUrl}/api/v1/health`;

  console.log(`⏰ Keep-alive enabled: pinging ${healthUrl} every 14 mins`);

  return setInterval(async () => {
    try {
      const res = await fetch(healthUrl);
      console.log(`🏓 Keep-alive ping sent. Status: ${res.status}`);
    } catch (err) {
      console.error('❌ Keep-alive ping error:', err instanceof Error ? err.message : err);
    }
  }, INTERVAL);
}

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

  let keepAliveTimer: NodeJS.Timeout | null = null;

  const server = app.listen(PORT, () => {
    console.log('========================================================');
    console.log(`🧵 TSMS Backend API Server is running on port ${PORT}`);
    console.log(`📍 Liveness Probe:  http://localhost:${PORT}/api/v1/health`);
    console.log(`📍 Readiness Probe: http://localhost:${PORT}/api/v1/ready`);
    console.log(`⚙️  Environment:     ${process.env.NODE_ENV || 'development'}`);
    console.log('========================================================');

    keepAliveTimer = startKeepAlive();
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Gracefully shutting down TSMS API server...`);
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
    }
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
