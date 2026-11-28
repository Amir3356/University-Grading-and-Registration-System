/**
 * Functions the withdrawal-service publishes to other services over
 * POST /internal/rpc/:fn (see @ugs/shared/rpc). Only names listed here are callable.
 */
import { listReasonCategories } from '../repositories/withdrawalRepository.js';

export const rpcHandlers = {
  listReasonCategories,
};
