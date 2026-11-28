/**
 * Starts one microservice: verifies the database pool, listens on the
 * service's port and drains the pool on shutdown.
 */
import '../config/env.js';
import { testConnection, closePool, getPoolStatus } from '../config/database.js';
import { servicePort } from '../config/services.js';

/**
 * @param {object} options
 * @param {string} options.name
 * @param {import('express').Express} options.app
 * @param {(server: import('http').Server) => void} [options.onListening]
 */
export async function startService({ name, app, onListening = null }) {
  const tag = `[${name}-service]`;
  const port = servicePort(name);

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

  const shutdown = (signal) => {
    console.log(`${tag} Received ${signal}, shutting down...`);
    server.close(async () => {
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
