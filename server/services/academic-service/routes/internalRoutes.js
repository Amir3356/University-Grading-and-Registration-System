/**
 * Functions the academic-service publishes to other services over
 * POST /internal/rpc/:fn (see @ugs/shared/rpc). Only names listed here are callable.
 */
import { getCurrentSemester } from '../repositories/calendarRepository.js';
import { findByCode as findDepartmentByCode } from '../repositories/departmentRepository.js';

export const rpcHandlers = {
  getCurrentSemester,
  findDepartmentByCode,
};
