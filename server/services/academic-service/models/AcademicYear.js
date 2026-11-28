/**
 * AcademicYear model: table `academic_years`, owned by academic-service.
 * Derived from migrations/003_academic_calendar.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AcademicYearRow
 * @property {string} id VARCHAR(32)
 * @property {string} name VARCHAR(9)
 * @property {Date} start_date DATE
 * @property {Date} end_date DATE
 * @property {boolean} is_current BOOLEAN
 * @property {Date} created_at TIMESTAMPTZ
 */
export const AcademicYearModel = Object.freeze({
  table: 'academic_years',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'name',
    'start_date',
    'end_date',
    'is_current',
    'created_at',
  ]),
  references: Object.freeze([]),
});
