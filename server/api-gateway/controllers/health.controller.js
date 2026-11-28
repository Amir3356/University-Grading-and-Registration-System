/**
 * Health controller: reports the gateway plus every microservice.
 * A service outage makes the gateway "degraded" (HTTP 503), not down.
 */
import config from '../config/index.js';

export async function getHealth(req, res) {
  const checks = await Promise.all(
    Object.entries(config.SERVICES).map(async ([name, url]) => {
      try {
        const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(config.HEALTH_TIMEOUT_MS) });
        return [name.toLowerCase(), r.ok ? 'healthy' : `unhealthy (HTTP ${r.status})`];
      } catch {
        return [name.toLowerCase(), 'unreachable'];
      }
    })
  );
  const healthy = checks.every(([, status]) => status === 'healthy');
  res.status(healthy ? 200 : 503).json({
    service: 'api-gateway',
    status: healthy ? 'healthy' : 'degraded',
    services: Object.fromEntries(checks),
    timestamp: new Date().toISOString(),
  });
}

/** Liveness only (used by the container health check). */
export function getLiveness(req, res) {
  res.json({ service: 'api-gateway', status: 'alive' });
}
