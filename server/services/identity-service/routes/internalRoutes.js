/**
 * Functions the identity-service publishes to other services over
 * POST /internal/rpc/:fn (see @ugs/shared/rpc). Only names listed here are callable.
 */
import { listStudents, listTeachers, getStudentById } from '../repositories/userRepository.js';

export const rpcHandlers = {
  listStudents,
  listTeachers,
  getStudentById,
};
