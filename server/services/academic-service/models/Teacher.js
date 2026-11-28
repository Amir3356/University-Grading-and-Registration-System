/**
 * Teacher model: table `teachers`, owned by academic-service.
 * Derived from migrations/002_departments_academics.sql (keep in sync when the schema changes).
 *
 * @typedef {object} TeacherRow
 * @property {string} id VARCHAR(32)
 * @property {string} user_id VARCHAR(32) -> users
 * @property {string} employee_number VARCHAR(30)
 * @property {string} department_id VARCHAR(32) -> departments
 * @property {string} title VARCHAR(20)
 * @property {string|null} specialization VARCHAR(120)
 * @property {string|null} office_room VARCHAR(30)
 * @property {Date} hire_date DATE
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const TeacherModel = Object.freeze({
  table: 'teachers',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'user_id',
    'employee_number',
    'department_id',
    'title',
    'specialization',
    'office_room',
    'hire_date',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['departments', 'users']),
});
