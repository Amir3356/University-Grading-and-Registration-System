/**
 * User model: table `users`, owned by identity-service.
 * Derived from migrations/001_auth_identity.sql (keep in sync when the schema changes).
 *
 * @typedef {object} UserRow
 * @property {string} id VARCHAR(32)
 * @property {string} role_id VARCHAR(20) -> roles
 * @property {string} username VARCHAR(32)
 * @property {string} first_name VARCHAR(80)
 * @property {string} last_name VARCHAR(80)
 * @property {string} email VARCHAR(160)
 * @property {string|null} phone VARCHAR(30)
 * @property {string} password_hash VARCHAR(255)
 * @property {boolean} must_change_password BOOLEAN
 * @property {string} status VARCHAR(10)
 * @property {string|null} deactivation_reason TEXT
 * @property {Date|null} last_login_at TIMESTAMPTZ
 * @property {boolean} is_seed BOOLEAN
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date} updated_at TIMESTAMPTZ
 * @property {string|null} created_by VARCHAR(32) -> users
 */
export const UserModel = Object.freeze({
  table: 'users',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'role_id',
    'username',
    'first_name',
    'last_name',
    'email',
    'phone',
    'password_hash',
    'must_change_password',
    'status',
    'deactivation_reason',
    'last_login_at',
    'is_seed',
    'created_at',
    'updated_at',
    'created_by',
  ]),
  references: Object.freeze(['roles']),
});
