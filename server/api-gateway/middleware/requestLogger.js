import crypto from 'node:crypto';
import morgan from 'morgan';

morgan.token('request-id', (req) => req.headers['x-request-id']);

const logger = morgan('[api-gateway] :method :url -> :status :response-time ms (req :request-id)');

/**
 * Tags every request with an X-Request-ID (kept if nginx or the client already
 * set one) so a request can be traced across nginx, the gateway and the services.
 */
export default function requestLogger(req, res, next) {
  if (!req.headers['x-request-id']) req.headers['x-request-id'] = crypto.randomUUID();
  res.setHeader('X-Request-ID', req.headers['x-request-id']);
  logger(req, res, next);
}
