/**
 * Department model: table `departments`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} DepartmentRow
 * @property {string} id VARCHAR(32)
 * @property {string} code VARCHAR(6)
 * @property {string} name VARCHAR(120)
 * @property {string|null} description TEXT
 * @property {string|null} head_teacher_id VARCHAR(32)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const DepartmentModel = Object.freeze({
  table: 'departments',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'code',
    'name',
    'description',
    'head_teacher_id',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze([]),
});
