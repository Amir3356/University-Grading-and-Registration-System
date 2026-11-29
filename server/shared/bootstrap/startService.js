/**
 * Starts one microservice: verifies the database pool, listens on the
 * service's port and drains the pool on shutdown.
 */
import '../config/env.js';
import { testConnection, closePool, getPoolStatus } from '../config/database.js';
import { servicePort } from '../config/services.js';
import { startOutboxRelay, stopOutboxRelay } from '../events/outboxRelay.js';
import { closeCache } from '../cache/index.js';

/**
 * @param {object} options
 * @param {string} options.name
 * @param {import('express').Express} options.app
 * @param {(server: import('http').Server) => void} [options.onListening]
 * @param {() => (void|Promise<void>)} [options.onShutdown]  cleanup run before the pool is closed
 */
export async function startService({ name, app, onListening = null, onShutdown = null }) {
  const tag = `[${name}-service]`;
  const port = servicePort(name);
  // Recorded as source_service on outbox events
  process.env.UGS_SERVICE_NAME = name;

  try {
    const dbInfo = await testConnection();
    const poolStats = getPoolStatus();
    console.log(`${tag} Database "${dbInfo.database}" as "${dbInfo.user}" (${dbInfo.latencyMs}ms, pool total ${poolStats.totalCount})`);
  } catch (err) {
    console.error(`${tag} Failed to connect to database:`, err);
    process.exit(1);
  }

  const server = app.listen(port, process.env.SERVICE_HOST || '0.0.0.0', () => {
    console.log(`${tag} Listening on http://localhost:${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`${tag} Port ${port} is already in use. Stop it with: lsof -ti :${port} | xargs kill`);
    } else {
      console.error(`${tag} HTTP server error:`, err);
    }
    process.exit(1);
  });

  if (onListening) onListening(server);

  // Relay this service's outbox events to Kafka (see events/outboxRelay.js)
  startOutboxRelay(name);

  const shutdown = (signal) => {
    console.log(`${tag} Received ${signal}, shutting down...`);
    server.close(async () => {
      try {
        await stopOutboxRelay();
        if (onShutdown) await onShutdown();
        await closeCache();
      } catch (err) {
        console.error(`${tag} Shutdown hook failed:`, err.message);
      }
      await closePool();
      process.exit(0);
    });
    // Do not hang forever on keep-alive / WebSocket connections.
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}
