/**
 * Internal RPC endpoint.
 *
 * A service exposes a whitelisted set of functions to other services:
 *   POST /internal/rpc/:fn   body: { "args": [...] }   ->   { "result": ... }
 *
 * Errors keep their AppError kind/status so the calling service's error
 * handler returns exactly the same response the monolith did.
 */
import { Router } from 'express';
import { requireInternalKey } from '../middleware/internalAuth.js';
import { AppError } from '../utils/errors.js';

/**
 * @param {Record<string, Function>} handlers
 */
export function createRpcRouter(handlers) {
  const router = Router();

  router.post('/:fn', requireInternalKey, async (req, res) => {
    const handler = Object.hasOwn(handlers, req.params.fn) ? handlers[req.params.fn] : null;
    if (typeof handler !== 'function') {
      return res.status(404).json({ error: { kind: 'not_found', message: `Unknown RPC "${req.params.fn}"`, status: 404 } });
    }

    // JSON turns `undefined` arguments into `null`; restore them so default parameters still apply.
    const args = (Array.isArray(req.body?.args) ? req.body.args : []).map((a) => (a === null ? undefined : a));

    try {
      const result = await handler(...args);
      res.json({ result: result === undefined ? null : result });
    } catch (err) {
      if (err instanceof AppError) {
        return res.status(err.status).json({
          error: { kind: err.kind, message: err.message, status: err.status, fieldErrors: err.fieldErrors || null },
        });
      }
      console.error(`[RPC] ${req.params.fn} failed:`, err);
      res.status(500).json({ error: { kind: 'server_error', message: err.message || 'Internal error', status: 500 } });
    }
  });

  return router;
}
