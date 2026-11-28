/**
 * Role model: table `roles`, owned by identity-service.
 * Derived from migrations/001_auth_identity.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RoleRow
 * @property {string} id VARCHAR(20)
 * @property {string} name VARCHAR(80)
 * @property {string|null} description TEXT
 */
export const RoleModel = Object.freeze({
  table: 'roles',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'name',
    'description',
  ]),
  references: Object.freeze([]),
});
