/**
 * Outbox relay: moves this service's events from `outbox_events` to Kafka.
 *
 * Started automatically by startService() in every microservice. Each service
 * relays only the rows it wrote (source_service = its name) to its own topic
 * `ugs.<service>.events`, oldest first, so its events keep their order.
 *
 *  - Wakes up immediately on PostgreSQL NOTIFY (sent on COMMIT by the outbox
 *    trigger) and also polls every OUTBOX_POLL_INTERVAL_MS as a fallback.
 *  - Rows are locked (FOR UPDATE SKIP LOCKED), sent to Kafka, and marked
 *    published only after Kafka acknowledges them (acks from all replicas).
 *  - If Kafka is down the rows stay unpublished; the relay backs off (up to
 *    OUTBOX_MAX_BACKOFF_MS, default 10 s) and retries. Nothing is dropped.
 *  - A crash after Kafka's ack but before the row is marked can resend that
 *    batch (at-least-once). Every message carries the outbox id so consumers
 *    can drop duplicates.
 *  - Published rows are deleted after OUTBOX_RETENTION_DAYS.
 */
import { pool, query, withTransaction } from '../config/database.js';
import { getProducer, resetProducer, ensureTopics, topicFor } from './kafka.js';

const BATCH_SIZE = Number(process.env.OUTBOX_BATCH_SIZE) || 100;
const POLL_INTERVAL_MS = Number(process.env.OUTBOX_POLL_INTERVAL_MS) || 2000;
const MAX_BACKOFF_MS = Number(process.env.OUTBOX_MAX_BACKOFF_MS) || 10000;
const RETENTION_DAYS = Number(process.env.OUTBOX_RETENTION_DAYS) || 7;
const SEND_TIMEOUT_MS = Number(process.env.OUTBOX_SEND_TIMEOUT_MS) || 10000;
const LISTEN_RETRY_MS = 5000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

const state = {
  service: null,
  topic: null,
  running: false,
  draining: false,
  drainAgain: false,
  topicReady: false,
  failures: 0,
  retryAt: 0,
  timers: {},
  listenClient: null,
};
const stats = { published: 0, lastPublishedAt: null, lastError: null };

/** Fail fast instead of waiting on the Kafka client's long internal retries. */
function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms / 1000}s (is Kafka reachable?)`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function publishBatch() {
  let ids = [];
  try {
    return await withTransaction(async (client) => {
      const res = await client.query(
        `SELECT id, event_type, payload, source_service, created_at
           FROM outbox_events
          WHERE published_at IS NULL AND source_service = $1
          ORDER BY id
          LIMIT $2
            FOR UPDATE SKIP LOCKED`,
        [state.service, BATCH_SIZE]
      );
      const rows = res.rows;
      if (!rows.length) return 0;
      ids = rows.map((r) => r.id);

      if (!state.topicReady) {
        await withTimeout(ensureTopics([state.topic]), SEND_TIMEOUT_MS, 'Creating the Kafka topic');
        state.topicReady = true;
      }
      const producer = await withTimeout(getProducer(), SEND_TIMEOUT_MS, 'Connecting to Kafka');
      // If a timed-out send still lands later, the retry is a duplicate: consumers drop it by outbox id
      await withTimeout(producer.send({
        topic: state.topic,
        acks: -1,
        messages: rows.map((r) => ({
          key: r.event_type,
          value: JSON.stringify({
            id: String(r.id),
            type: r.event_type,
            payload: r.payload || {},
            source: r.source_service,
            createdAt: new Date(r.created_at).toISOString(),
          }),
          headers: { 'event-type': r.event_type, 'outbox-id': String(r.id), source: r.source_service },
        })),
      }), SEND_TIMEOUT_MS, 'Publishing to Kafka');

      // Only now, after Kafka has acknowledged the batch
      await client.query(
        `UPDATE outbox_events
            SET published_at = now(), attempts = attempts + 1, last_error = NULL
          WHERE id = ANY($1::bigint[])`,
        [ids]
      );
      stats.published += rows.length;
      stats.lastPublishedAt = new Date().toISOString();
      return rows.length;
    });
  } catch (err) {
    // The transaction rolled back, so the rows are still unpublished. Record the attempt.
    if (ids.length) {
      await query(
        `UPDATE outbox_events SET attempts = attempts + 1, last_error = $2 WHERE id = ANY($1::bigint[])`,
        [ids, String(err.message).slice(0, 500)]
      ).catch(() => {});
    }
    throw err;
  }
}

/** Publish until this service's outbox is empty. Concurrent triggers are coalesced. */
async function drain() {
  if (!state.running) return;
  if (state.draining) {
    state.drainAgain = true;
    return;
  }
  if (Date.now() < state.retryAt) return; // backing off after a failure
  state.draining = true;
  try {
    do {
      state.drainAgain = false;
      const count = await publishBatch();
      if (count === BATCH_SIZE) state.drainAgain = true;
    } while (state.drainAgain && state.running);
    if (state.failures) console.log(`[OutboxRelay:${state.service}] Kafka reachable again, backlog delivered`);
    state.failures = 0;
    state.retryAt = 0;
    stats.lastError = null;
  } catch (err) {
    state.failures += 1;
    const backoff = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(state.failures - 1, 5));
    state.retryAt = Date.now() + backoff;
    stats.lastError = err.message;
    console.warn(`[OutboxRelay:${state.service}] Publish to Kafka failed (attempt ${state.failures}), retrying in ${backoff / 1000}s: ${err.message}`);
    state.topicReady = false;
    await resetProducer();
  } finally {
    state.draining = false;
  }
}

async function listen() {
  if (!state.running) return;
  try {
    const client = await pool.connect();
    state.listenClient = client;
    client.on('notification', (msg) => {
      // payload = source_service of the inserted row
      if (!msg.payload || msg.payload === state.service) drain();
    });
    client.on('error', (err) => {
      console.warn(`[OutboxRelay:${state.service}] LISTEN connection lost, reconnecting: ${err.message}`);
      dropListenClient(true);
      scheduleListen();
    });
    await client.query('LISTEN outbox_events');
    drain();
  } catch (err) {
    console.warn(`[OutboxRelay:${state.service}] Could not LISTEN (retrying): ${err.message}`);
    dropListenClient(true);
    scheduleListen();
  }
}

function scheduleListen() {
  if (!state.running || state.timers.listen) return;
  state.timers.listen = setTimeout(() => {
    state.timers.listen = null;
    listen();
  }, LISTEN_RETRY_MS);
}

function dropListenClient(destroy) {
  const client = state.listenClient;
  if (!client) return;
  state.listenClient = null;
  client.removeAllListeners('notification');
  try {
    client.release(destroy ? new Error('outbox listener closed') : undefined);
  } catch {
    /* already released */
  }
}

async function cleanup() {
  try {
    const res = await query(
      `DELETE FROM outbox_events
        WHERE source_service = $1 AND published_at IS NOT NULL
          AND published_at < now() - make_interval(days => $2)`,
      [state.service, RETENTION_DAYS]
    );
    if (res.rowCount) console.log(`[OutboxRelay:${state.service}] Removed ${res.rowCount} published event(s) older than ${RETENTION_DAYS} days`);
  } catch {
    /* table may not exist yet during first start-up; retried next hour */
  }
}

export function startOutboxRelay(serviceName) {
  if (state.running) return;
  state.service = serviceName;
  state.topic = topicFor(serviceName);
  state.running = true;
  listen();
  state.timers.poll = setInterval(drain, POLL_INTERVAL_MS);
  state.timers.cleanup = setInterval(cleanup, CLEANUP_INTERVAL_MS);
  cleanup();
  console.log(`[OutboxRelay:${serviceName}] Relaying outbox -> Kafka topic ${state.topic}`);
}

export async function stopOutboxRelay() {
  if (!state.running) return;
  state.running = false;
  clearInterval(state.timers.poll);
  clearInterval(state.timers.cleanup);
  clearTimeout(state.timers.listen);
  state.timers = {};
  if (state.listenClient) {
    await state.listenClient.query('UNLISTEN *').catch(() => {});
    dropListenClient(false);
  }
  for (let i = 0; i < 30 && state.draining; i++) await new Promise((r) => setTimeout(r, 100));
  await resetProducer();
}

/** For /health: relay state plus this service's unpublished backlog. */
export async function getOutboxRelayStatus() {
  let backlog = { pending: null, oldest_pending_seconds: null };
  try {
    const res = await query(
      `SELECT count(*)::int AS pending,
              COALESCE(EXTRACT(EPOCH FROM now() - min(created_at)), 0)::int AS oldest_pending_seconds
         FROM outbox_events
        WHERE published_at IS NULL AND source_service = $1`,
      [state.service]
    );
    backlog = res.rows[0];
  } catch {
    /* outbox table not created yet */
  }
  return {
    running: state.running,
    topic: state.topic,
    listening: Boolean(state.listenClient),
    pending: backlog.pending,
    oldestPendingSeconds: backlog.oldest_pending_seconds,
    kafkaFailures: state.failures,
    ...stats,
  };
}
