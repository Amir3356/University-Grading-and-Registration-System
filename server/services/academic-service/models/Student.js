/**
 * Student model: table `students`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} StudentRow
 * @property {string} id VARCHAR(32)
 * @property {string} user_id VARCHAR(32) -> users
 * @property {string} student_number VARCHAR(30)
 * @property {string} department_id VARCHAR(32) -> departments
 * @property {string} program_id VARCHAR(32) -> programs
 * @property {string} program_type VARCHAR(10)
 * @property {number} admission_year SMALLINT
 * @property {number} year_of_study SMALLINT
 * @property {Date|null} date_of_birth DATE
 * @property {string} academic_status VARCHAR(12)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const StudentModel = Object.freeze({
  table: 'students',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'user_id',
    'student_number',
    'department_id',
    'program_id',
    'program_type',
    'admission_year',
    'year_of_study',
    'date_of_birth',
    'academic_status',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['departments', 'programs', 'users']),
});
