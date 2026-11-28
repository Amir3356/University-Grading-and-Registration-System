/**
 * RefreshToken model: table `refresh_tokens`, owned by identity-service.
 * Derived from migrations/001_auth_identity.sql (keep in sync when the schema changes).
 *
 * @typedef {object} RefreshTokenRow
 * @property {string} id VARCHAR(32)
 * @property {string} user_id VARCHAR(32) -> users
 * @property {string} token_hash VARCHAR(255)
 * @property {string|null} user_agent VARCHAR(255)
 * @property {string|null} ip_address VARCHAR(45)
 * @property {Date} expires_at TIMESTAMPTZ
 * @property {Date|null} revoked_at TIMESTAMPTZ
 * @property {Date} created_at TIMESTAMPTZ
 */
export const RefreshTokenModel = Object.freeze({
  table: 'refresh_tokens',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'user_id',
    'token_hash',
    'user_agent',
    'ip_address',
    'expires_at',
    'revoked_at',
    'created_at',
  ]),
  references: Object.freeze(['users']),
});
