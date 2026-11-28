// Shared middleware (one implementation for all services) plus this service's own middleware.
export { authenticate, optionalAuthenticate } from '@ugs/shared/middleware/auth.js';
export {
  requireAbility,
  requireRoles,
  enforceDeptScope,
  attachAbility,
  checkAbility,
  assertAbility,
  defineAbilityFor,
  subject,
} from '@ugs/shared/middleware/authorize.js';
export { validateRequest } from '@ugs/shared/middleware/validate.js';
export { requireInternalKey } from '@ugs/shared/middleware/internalAuth.js';
