/**
 * Builds the Express app for one microservice with the same middleware
 * pipeline the monolith used (helmet, CORS, logging, cookies, body parsing,
 * input sanitisation, 404 + centralised error handling).
 *
 * Global API rate limiting now happens once, in the API gateway.
 */
import '../config/env.js';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { helmetSecurity, sanitizeInputs } from '../middleware/security.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { NotFoundError } from '../utils/errors.js';
import { getPoolStatus } from '../config/database.js';
import { createRpcRouter } from '../rpc/rpcServer.js';
import { getOutboxRelayStatus } from '../events/outboxRelay.js';
import { getCacheStatus } from '../cache/index.js';

/**
 * @param {object} options
 * @param {string} options.name                 service name (from the registry)
 * @param {import('express').Router} options.apiRouter   mounted at /api/v1
 * @param {Record<string, Function>} [options.rpc]       functions published to other services
 * @param {(app: import('express').Express) => void} [options.configure]  extra routes, registered before the generic ones (e.g. a custom /health)
 */
export function createServiceApp({ name, apiRouter, rpc = null, configure = null }) {
  const app = express();

  // Requests arrive through the gateway; trust private-network proxies so
  // req.ip is the real client IP (used by the login rate limiter and audit log).
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');

  app.use(helmetSecurity);
  app.use(cors({ origin: true, credentials: true }));
  app.use(morgan(`[${name}] :method :url :status :response-time ms`));
  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Service-to-service endpoints (/internal/*) carry data that was already
  // sanitised at the public edge, so they are mounted before sanitizeInputs.
  if (rpc) app.use('/internal/rpc', createRpcRouter(rpc));
  if (configure) configure(app);

  app.use(sanitizeInputs);

  app.get('/health', async (req, res) => {
    res.status(200).json({
      service: name,
      status: 'healthy',
      pool: getPoolStatus(),
      outbox: await getOutboxRelayStatus(), // events waiting for / delivered to Kafka
      cache: getCacheStatus(), // Redis: connected, hits, misses
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1', apiRouter);

  app.use((req, res, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
  });
  app.use(errorHandler);

  return app;
}
