/**
 * Semester model: table `semesters`, owned by academic-service.
 * Derived from migrations/003_academic_calendar.sql (keep in sync when the schema changes).
 *
 * @typedef {object} SemesterRow
 * @property {string} id VARCHAR(32)
 * @property {string} academic_year_id VARCHAR(32) -> academic_years
 * @property {string} term VARCHAR(10)
 * @property {string} name VARCHAR(60)
 * @property {number} sort_order SMALLINT
 * @property {Date} start_date DATE
 * @property {Date} end_date DATE
 * @property {Date} grade_submission_deadline DATE
 * @property {Date|null} withdrawal_deadline DATE
 * @property {boolean} is_current BOOLEAN
 * @property {string} status VARCHAR(10)
 * @property {Date} created_at TIMESTAMPTZ
 */
export const SemesterModel = Object.freeze({
  table: 'semesters',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'academic_year_id',
    'term',
    'name',
    'sort_order',
    'start_date',
    'end_date',
    'grade_submission_deadline',
    'withdrawal_deadline',
    'is_current',
    'status',
    'created_at',
  ]),
  references: Object.freeze(['academic_years']),
});
