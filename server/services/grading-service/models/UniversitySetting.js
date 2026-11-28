/**
 * UniversitySetting model: table `university_settings`, owned by grading-service.
 * Derived from migrations/008_settings_policies.sql (keep in sync when the schema changes).
 *
 * @typedef {object} UniversitySettingRow
 * @property {number} id SMALLINT
 * @property {string} name VARCHAR(160)
 * @property {string} short_name VARCHAR(20)
 * @property {string|null} motto VARCHAR(160)
 * @property {string|null} address VARCHAR(255)
 * @property {string} email VARCHAR(160)
 * @property {string|null} phone VARCHAR(30)
 * @property {string|null} website VARCHAR(160)
 * @property {string} registrar_name VARCHAR(120)
 * @property {string|null} updated_by VARCHAR(32) -> users
 * @property {Date} updated_at TIMESTAMPTZ
 */
export const UniversitySettingModel = Object.freeze({
  table: 'university_settings',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'name',
    'short_name',
    'motto',
    'address',
    'email',
    'phone',
    'website',
    'registrar_name',
    'updated_by',
    'updated_at',
  ]),
  references: Object.freeze(['users']),
});
