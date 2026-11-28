/**
 * Program model: table `programs`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} ProgramRow
 * @property {string} id VARCHAR(32)
 * @property {string} department_id VARCHAR(32) -> departments
 * @property {string} code VARCHAR(20)
 * @property {string} name VARCHAR(160)
 * @property {number} duration_years SMALLINT
 * @property {number} required_credits SMALLINT
 * @property {string} status VARCHAR(10)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const ProgramModel = Object.freeze({
  table: 'programs',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'department_id',
    'code',
    'name',
    'duration_years',
    'required_credits',
    'status',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['departments']),
});
