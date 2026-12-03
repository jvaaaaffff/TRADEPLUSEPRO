import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap() {
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[TradePulse API] Listening on http://localhost:${env.PORT}`);
    console.log(`[TradePulse API] Health check -> http://localhost:${env.PORT}/api/health`);
  });

  // Connect immediately without blocking HTTP server startup
  void connectDatabase();

  // Periodic background reconnect if MongoDB starts after the API server
  const reconnectTimer = setInterval(() => {
    void connectDatabase().then((connected) => {
      if (connected) clearInterval(reconnectTimer);
    });
  }, 15000);
  reconnectTimer.unref();

  const shutdown = async (signal: string) => {
    console.log(`\n[TradePulse API] Received ${signal}. Shutting down gracefully...`);
    clearInterval(reconnectTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[TradePulse API] Fatal startup error:', err);
  process.exit(1);
});
