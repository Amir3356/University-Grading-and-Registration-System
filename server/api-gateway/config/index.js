/**
 * API gateway configuration: where every microservice lives.
 *
 * Values come from api-gateway/.env (or real environment variables, which win).
 * Docker Compose overrides the *_SERVICE_URL values with container names.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const url = (name, port) => (process.env[`${name}_SERVICE_URL`] || `http://127.0.0.1:${port}`).replace(/\/+$/, '');

export default {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.API_GATEWAY_PORT) || 4000,
  PROXY_TIMEOUT_MS: Number(process.env.PROXY_TIMEOUT_MS) || 30000,
  CONNECT_TIMEOUT_MS: Number(process.env.CONNECT_TIMEOUT_MS) || 5000,
  HEALTH_TIMEOUT_MS: Number(process.env.HEALTH_TIMEOUT_MS) || 2000,

  // Service URLs
  SERVICES: {
    IDENTITY: url('IDENTITY', 5001),
    ACADEMIC: url('ACADEMIC', 5002),
    REGISTRATION: url('REGISTRATION', 5003),
    GRADING: url('GRADING', 5004),
    WITHDRAWAL: url('WITHDRAWAL', 5005),
    COMPLAINT: url('COMPLAINT', 5006),
    NOTIFICATION: url('NOTIFICATION', 5007),
    REPORT: url('REPORT', 5008),
    AUDIT: url('AUDIT', 5009),
  },
};
