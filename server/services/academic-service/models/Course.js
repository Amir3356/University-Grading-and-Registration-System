/**
 * Course model: table `courses`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} CourseRow
 * @property {string} id VARCHAR(32)
 * @property {string} code VARCHAR(10)
 * @property {string} title VARCHAR(160)
 * @property {string} department_id VARCHAR(32) -> departments
 * @property {number} credit_hours SMALLINT
 * @property {number} level SMALLINT
 * @property {string|null} description TEXT
 * @property {string} status VARCHAR(10)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const CourseModel = Object.freeze({
  table: 'courses',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'code',
    'title',
    'department_id',
    'credit_hours',
    'level',
    'description',
    'status',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['departments']),
});
