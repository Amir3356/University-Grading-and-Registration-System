import { internalApiKey } from '../config/services.js';
import { ForbiddenError } from '../utils/errors.js';

/**
 * Guards /internal/* endpoints so only other UGS services (which know
 * INTERNAL_API_KEY) can call them. The gateway never proxies /internal.
 */
export function requireInternalKey(req, res, next) {
  if (req.headers['x-internal-key'] !== internalApiKey()) {
    return next(new ForbiddenError('Internal endpoint.'));
  }
  next();
}
