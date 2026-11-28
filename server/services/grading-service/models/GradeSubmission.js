/**
 * GradeSubmission model: table `grade_submissions`, owned by grading-service.
 * Derived from migrations/005_assessments_grading.sql (keep in sync when the schema changes).
 *
 * @typedef {object} GradeSubmissionRow
 * @property {string} id VARCHAR(32)
 * @property {string} offering_id VARCHAR(32) -> course_offerings
 * @property {string} submitted_by VARCHAR(32) -> users
 * @property {Date} submitted_at TIMESTAMPTZ
 * @property {string|null} note TEXT
 * @property {number} student_count SMALLINT
 * @property {string} status VARCHAR(10)
 */
export const GradeSubmissionModel = Object.freeze({
  table: 'grade_submissions',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'offering_id',
    'submitted_by',
    'submitted_at',
    'note',
    'student_count',
    'status',
  ]),
  references: Object.freeze(['course_offerings', 'users']),
});
