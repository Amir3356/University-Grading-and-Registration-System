/**
 * CourseEnrollment model: table `course_enrollments`, owned by grading-service.
 * Derived from migrations/004_offerings_enrollments.sql (keep in sync when the schema changes).
 *
 * @typedef {object} CourseEnrollmentRow
 * @property {string} id VARCHAR(32)
 * @property {string} offering_id VARCHAR(32) -> course_offerings
 * @property {string} student_id VARCHAR(32) -> students
 * @property {string} status VARCHAR(10)
 * @property {boolean} is_repeat BOOLEAN
 * @property {Date} enrolled_at TIMESTAMPTZ
 * @property {Date|null} withdrawn_at TIMESTAMPTZ
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const CourseEnrollmentModel = Object.freeze({
  table: 'course_enrollments',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'offering_id',
    'student_id',
    'status',
    'is_repeat',
    'enrolled_at',
    'withdrawn_at',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['course_offerings', 'students']),
});
