/**
 * Internal RPC client.
 *
 *   const grading = createServiceClient('grading');
 *   const scale = await grading.getActiveGradeScale();
 *
 * Results travel as JSON, so Date values arrive as ISO strings (the same
 * form they had in the monolith's HTTP responses).
 */
import { serviceUrl, internalApiKey } from '../config/services.js';
import { AppError } from '../utils/errors.js';

const RPC_TIMEOUT_MS = Number(process.env.RPC_TIMEOUT_MS) || 15000;

async function call(service, fn, args) {
  let res;
  try {
    res = await fetch(`${serviceUrl(service)}/internal/rpc/${encodeURIComponent(fn)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-key': internalApiKey() },
      body: JSON.stringify({ args }),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
    });
  } catch (err) {
    console.error(`[RPC] ${service}.${fn} unreachable:`, err.message);
    throw new AppError('service_unavailable', `The ${service} service is currently unavailable.`, 503);
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = body.error || {};
    throw new AppError(e.kind || 'server_error', e.message || `${service}.${fn} failed`, e.status || res.status, e.fieldErrors || null);
  }
  return body.result;
}

/**
 * @param {string} service  name from the service registry
 * @returns {Record<string, (...args: any[]) => Promise<any>>}
 */
export function createServiceClient(service) {
  return new Proxy(
    {},
    {
      get(_target, fn) {
        if (typeof fn !== 'string' || fn === 'then') return undefined;
        return (...args) => call(service, fn, args);
      },
    }
  );
}
