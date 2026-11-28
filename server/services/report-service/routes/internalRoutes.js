/**
 * Functions the report-service publishes to other services over
 * POST /internal/rpc/:fn (see @ugs/shared/rpc). Only names listed here are callable.
 */
import { getStudentTranscriptData } from '../repositories/reportRepository.js';

export const rpcHandlers = {
  getStudentTranscriptData,
};
