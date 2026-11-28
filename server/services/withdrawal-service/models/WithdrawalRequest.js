/**
 * WithdrawalRequest model: table `withdrawal_requests`, owned by withdrawal-service.
 * Derived from migrations/006_withdrawals.sql (keep in sync when the schema changes).
 *
 * @typedef {object} WithdrawalRequestRow
 * @property {string} id VARCHAR(32)
 * @property {string} reference_no VARCHAR(12)
 * @property {string} student_id VARCHAR(32) -> students
 * @property {string} scope VARCHAR(10)
 * @property {string|null} semester_id VARCHAR(32) -> semesters
 * @property {string|null} enrollment_id VARCHAR(32) -> course_enrollments
 * @property {string} reason_category_id VARCHAR(30) -> withdrawal_reason_categories
 * @property {string} reason TEXT
 * @property {string} status VARCHAR(10)
 * @property {Date} submitted_at TIMESTAMPTZ
 * @property {string|null} decided_by VARCHAR(32) -> users
 * @property {Date|null} decided_at TIMESTAMPTZ
 * @property {string|null} admin_notes TEXT
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const WithdrawalRequestModel = Object.freeze({
  table: 'withdrawal_requests',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'reference_no',
    'student_id',
    'scope',
    'semester_id',
    'enrollment_id',
    'reason_category_id',
    'reason',
    'status',
    'submitted_at',
    'decided_by',
    'decided_at',
    'admin_notes',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['course_enrollments', 'semesters', 'students', 'users', 'withdrawal_reason_categories']),
});
