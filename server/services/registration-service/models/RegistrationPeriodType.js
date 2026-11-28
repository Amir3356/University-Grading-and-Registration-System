/**
 * RegistrationPeriodType model: table `registration_period_types`, owned by registration-service.
 * Derived from migrations/003_registration.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RegistrationPeriodTypeRow
 * @property {string} period_id VARCHAR(32) -> registration_periods
 * @property {string} registration_type_id VARCHAR(20) -> registration_types
 */
export const RegistrationPeriodTypeModel = Object.freeze({
  table: 'registration_period_types',
  primaryKey: Object.freeze(['period_id', 'registration_type_id']),
  columns: Object.freeze([
    'period_id',
    'registration_type_id',
  ]),
  references: Object.freeze(['registration_periods', 'registration_types']),
});
