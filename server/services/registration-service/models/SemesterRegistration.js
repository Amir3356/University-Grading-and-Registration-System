/**
 * SemesterRegistration model: table `semester_registrations`, owned by registration-service.
 * Derived from migrations/003_registration.sql (keep in sync when the schema changes).
 *
 * @typedef {object} SemesterRegistrationRow
 * @property {string} id VARCHAR(32)
 * @property {string} student_id VARCHAR(32) -> students
 * @property {string} semester_id VARCHAR(32) -> semesters
 * @property {string} period_id VARCHAR(32) -> registration_periods
 * @property {string} registration_type_id VARCHAR(20) -> registration_types
 * @property {string} status VARCHAR(10)
 * @property {Date} submitted_at TIMESTAMPTZ
 * @property {string|null} reviewed_by VARCHAR(32) -> users
 * @property {Date|null} reviewed_at TIMESTAMPTZ
 * @property {string|null} remarks TEXT
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 * @property {string} cafe_status VARCHAR(20)
 */
export const SemesterRegistrationModel = Object.freeze({
  table: 'semester_registrations',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'student_id',
    'semester_id',
    'period_id',
    'registration_type_id',
    'status',
    'submitted_at',
    'reviewed_by',
    'reviewed_at',
    'remarks',
    'created_at',
    'updated_at',
    'cafe_status',
  ]),
  references: Object.freeze(['registration_periods', 'registration_types', 'semesters', 'students', 'users']),
});
