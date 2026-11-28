/**
 * AuditLog model: table `audit_logs`, owned by audit-service.
 * Derived from migrations/015_create_audit_logs.sql (keep in sync when the schema changes).
 *
 * @typedef {object} AuditLogRow
 * @property {string} id VARCHAR(32)
 * @property {string|null} actor_id VARCHAR(32)
 * @property {string|null} actor_username VARCHAR(50)
 * @property {string} actor_name VARCHAR(160)
 * @property {string} actor_role VARCHAR(32)
 * @property {string|null} actor_email VARCHAR(160)
 * @property {string|null} department_id VARCHAR(32)
 * @property {string|null} department_name VARCHAR(120)
 * @property {string|null} department_code VARCHAR(20)
 * @property {string} action VARCHAR(20)
 * @property {string} entity_type VARCHAR(50)
 * @property {string|null} entity_id VARCHAR(64)
 * @property {string|null} entity_name VARCHAR(255)
 * @property {string} description TEXT
 * @property {object} details JSONB
 * @property {string|null} ip_address VARCHAR(45)
 * @property {string|null} user_agent TEXT
 * @property {Date} created_at TIMESTAMPTZ
 */
export const AuditLogModel = Object.freeze({
  table: 'audit_logs',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'actor_id',
    'actor_username',
    'actor_name',
    'actor_role',
    'actor_email',
    'department_id',
    'department_name',
    'department_code',
    'action',
    'entity_type',
    'entity_id',
    'entity_name',
    'description',
    'details',
    'ip_address',
    'user_agent',
    'created_at',
  ]),
  references: Object.freeze([]),
});
