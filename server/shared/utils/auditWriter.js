import { query } from '../config/database.js';
import { newId } from './idGenerator.js';

/**
 * Creates an immutable audit log record.
 */
export async function createAuditEntry(data, client = null) {
  const runner = client ? client.query.bind(client) : query;
  const id = newId('aud');

  const sql = `
    INSERT INTO audit_logs (
      id, actor_id, actor_username, actor_name, actor_role, actor_email,
      department_id, department_name, department_code,
      action, entity_type, entity_id, entity_name,
      description, details, ip_address, user_agent, created_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9,
      $10, $11, $12, $13,
      $14, $15, $16, $17, NOW()
    )
    RETURNING *;
  `;

  const values = [
    id,
    data.actorId ?? null,
    data.actorUsername ?? null,
    data.actorName ?? 'System',
    data.actorRole ?? 'system',
    data.actorEmail ?? null,
    data.departmentId ?? null,
    data.departmentName ?? null,
    data.departmentCode ?? null,
    data.action,
    data.entityType,
    data.entityId ?? null,
    data.entityName ?? null,
    data.description,
    JSON.stringify(data.details ?? {}),
    data.ipAddress ?? null,
    data.userAgent ?? null,
  ];

  const res = await runner(sql, values);
  return res.rows[0];
}
