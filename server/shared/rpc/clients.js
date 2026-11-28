/**
 * Ready-made clients for the functions each service publishes on /internal/rpc.
 * The published functions are listed in each service's routes/internalRoutes.js.
 */
import { createServiceClient } from './rpcClient.js';

export const identityService = createServiceClient('identity');
export const academicService = createServiceClient('academic');
export const gradingService = createServiceClient('grading');
export const withdrawalService = createServiceClient('withdrawal');
export const reportService = createServiceClient('report');
