/**
 * Complaint model: table `complaints`, owned by complaint-service.
 * Derived from migrations/014_create_complaints.sql (keep in sync when the schema changes).
 *
 * @typedef {object} ComplaintRow
 * @property {string} id VARCHAR(32)
 * @property {string|null} reference_no VARCHAR(32)
 * @property {string} student_id VARCHAR(32) -> students
 * @property {string|null} course_id VARCHAR(32) -> courses
 * @property {string} category VARCHAR(64)
 * @property {string} priority VARCHAR(20)
 * @property {string} reason TEXT
 * @property {string} status VARCHAR(20)
 * @property {string|null} status_label VARCHAR(50)
 * @property {string|null} response TEXT
 * @property {string|null} responded_by VARCHAR(120)
 * @property {Date|null} responded_at TIMESTAMPTZ
 * @property {Date} submitted_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const ComplaintModel = Object.freeze({
  table: 'complaints',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'reference_no',
    'student_id',
    'course_id',
    'category',
    'priority',
    'reason',
    'status',
    'status_label',
    'response',
    'responded_by',
    'responded_at',
    'submitted_at',
    'updated_at',
  ]),
  references: Object.freeze(['courses', 'students']),
});
