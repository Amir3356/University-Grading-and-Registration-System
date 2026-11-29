/**
 * Event bus client: transactional outbox in front of Kafka.
 *
 * broadcastEvent() records the event in the `outbox_events` table (shared
 * PostgreSQL database). This service's outbox relay (events/outboxRelay.js)
 * then publishes it to the Kafka topic `ugs.<service>.events`, and marks it
 * published only after Kafka acknowledges it. If Kafka is down, events wait in
 * the table and are sent when it is back, so none are lost. Consumers (e.g.
 * notification-service, which pushes events to WebSocket clients) read Kafka.
 *
 * Usage (the signature is unchanged from the monolith):
 *   broadcastEvent('COURSE_CREATED', course);                 // after your write committed
 *   await broadcastEvent('GRADE_UPDATED', data, { client });  // inside your transaction:
 *                                                             // saved and announced only if it commits
 */
import { query } from '../config/database.js';

const INSERT_SQL = `INSERT INTO outbox_events (event_type, payload, source_service) VALUES ($1, $2::jsonb, $3)`;

function serialise(payload) {
  // Round-trip through JSON so Dates, undefined values etc. match what clients receive
  return JSON.stringify(payload ?? {});
}

/**
 * Record a real-time event for every connected WebSocket client.
 * Never throws: a failure is logged and the caller's request continues.
 *
 * @param {string} type
 * @param {object} [payload]
 * @param {{ client?: import('pg').PoolClient }} [options]  pass the transaction client to make the
 *        event part of that transaction (saved and announced only on COMMIT)
 * @returns {Promise<boolean>} true when the event was recorded
 */
export async function broadcastEvent(type, payload = {}, { client = null } = {}) {
  let body;
  try {
    body = serialise(payload);
  } catch (err) {
    console.warn(`[EventBus] Could not serialise event ${type}:`, err.message);
    return false;
  }
  const params = [type, body, process.env.UGS_SERVICE_NAME || null];

  if (!client) {
    try {
      await query(INSERT_SQL, params);
      return true;
    } catch (err) {
      console.error(`[EventBus] Could not record event ${type} in the outbox:`, err.message);
      return false;
    }
  }

  // Inside the caller's transaction: use a savepoint so an outbox failure never
  // aborts the business transaction itself.
  try {
    await client.query('SAVEPOINT ugs_outbox_event');
    await client.query(INSERT_SQL, params);
    await client.query('RELEASE SAVEPOINT ugs_outbox_event');
    return true;
  } catch (err) {
    try {
      await client.query('ROLLBACK TO SAVEPOINT ugs_outbox_event');
    } catch {
      /* transaction already aborted by the caller */
    }
    console.error(`[EventBus] Could not record event ${type} in the outbox:`, err.message);
    return false;
  }
}
