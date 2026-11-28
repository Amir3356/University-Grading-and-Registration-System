/**
 * RolePermission model: table `role_permissions`, owned by identity-service.
 * Derived from migrations/001_auth_identity.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RolePermissionRow
 * @property {string} role_id VARCHAR(20) -> roles
 * @property {string} permission VARCHAR(60)
 */
export const RolePermissionModel = Object.freeze({
  table: 'role_permissions',
  primaryKey: Object.freeze(['role_id', 'permission']),
  columns: Object.freeze([
    'role_id',
    'permission',
  ]),
  references: Object.freeze(['roles']),
});
