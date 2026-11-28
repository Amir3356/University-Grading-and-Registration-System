/**
 * Functions the grading-service publishes to other services over
 * POST /internal/rpc/:fn (see @ugs/shared/rpc). Only names listed here are callable.
 */
import { getActiveGradeScale, getAcademicPolicy, getGradebookData } from '../repositories/gradebookRepository.js';
import { getOfferingById, listOfferings } from '../repositories/offeringRepository.js';
import { listSubmissions } from '../repositories/submissionRepository.js';
import { getUniversitySettings } from '../repositories/settingsRepository.js';

export const rpcHandlers = {
  getActiveGradeScale,
  getAcademicPolicy,
  getUniversitySettings,
  getGradebookData,
  getOfferingById,
  listOfferings,
  listSubmissions,
};
