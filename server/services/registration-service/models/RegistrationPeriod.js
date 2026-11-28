/**
 * RegistrationPeriod model: table `registration_periods`, owned by registration-service.
 * Derived from migrations/003_registration.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RegistrationPeriodRow
 * @property {string} id VARCHAR(32)
 * @property {string} semester_id VARCHAR(32) -> semesters
 * @property {Date} start_date DATE
 * @property {Date} deadline DATE
 * @property {string} status VARCHAR(10)
 * @property {string} created_by VARCHAR(32) -> users
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const RegistrationPeriodModel = Object.freeze({
  table: 'registration_periods',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'semester_id',
    'start_date',
    'deadline',
    'status',
    'created_by',
    'created_at',
    'updated_at',
  ]),
  references: Object.freeze(['semesters', 'users']),
});
