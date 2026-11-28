import config from './config/index.js';
import app from './app.js';
import { handleUpgrade } from './controllers/websocket.controller.js';

const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`[api-gateway] Listening on http://localhost:${config.PORT} (${config.NODE_ENV})`);
  for (const [name, url] of Object.entries(config.SERVICES)) console.log(`[api-gateway]   ${name.padEnd(12)} -> ${url}`);
});

// WebSocket /ws -> notification-service
server.on('upgrade', handleUpgrade);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[api-gateway] Port ${config.PORT} is already in use. Stop it with: lsof -ti :${config.PORT} | xargs kill`);
  } else {
    console.error('[api-gateway] HTTP server error:', err);
  }
  process.exit(1);
});

const shutdown = (signal) => {
  console.log(`[api-gateway] Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
