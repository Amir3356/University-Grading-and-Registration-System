/**
 * RegistrationType model: table `registration_types`, owned by registration-service.
 * Derived from migrations/003_registration.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RegistrationTypeRow
 * @property {string} id VARCHAR(20)
 * @property {string} label VARCHAR(60)
 * @property {string|null} description TEXT
 * @property {boolean} is_active BOOLEAN
 */
export const RegistrationTypeModel = Object.freeze({
  table: 'registration_types',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'label',
    'description',
    'is_active',
  ]),
  references: Object.freeze([]),
});
