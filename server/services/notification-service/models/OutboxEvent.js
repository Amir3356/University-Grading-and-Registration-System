/**
 * OutboxEvent model: table `outbox_events`, owned by notification-service.
 * Derived from migrations/017_create_outbox_events.sql (keep in sync when the schema changes).
 *
 * Every service writes rows (via @ugs/shared/events/eventBus.js) and its outbox relay
 * (@ugs/shared/events/outboxRelay.js) publishes them to Kafka (ugs.<service>.events).
 *
 * @typedef {object} OutboxEventRow
 * @property {string} id BIGSERIAL (pg returns BIGINT as string)
 * @property {string} event_type VARCHAR(80)
 * @property {object} payload JSONB
 * @property {string|null} source_service VARCHAR(40)
 * @property {Date} created_at TIMESTAMPTZ
 * @property {Date|null} published_at TIMESTAMPTZ
 * @property {number} attempts INTEGER
 * @property {string|null} last_error TEXT
 */
export const OutboxEventModel = Object.freeze({
  table: 'outbox_events',
  primaryKey: Object.freeze(['id']),
  columns: Object.freeze([
    'id',
    'event_type',
    'payload',
    'source_service',
    'created_at',
    'published_at',
    'attempts',
    'last_error',
  ]),
  references: Object.freeze([]),
});
