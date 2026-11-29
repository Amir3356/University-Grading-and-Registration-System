/**
 * Kafka consumer: delivers every service's events to WebSocket clients.
 *
 * Subscribes to all `ugs.<service>.events` topics as consumer group
 * KAFKA_CONSUMER_GROUP (default "notification-service"), so several
 * notification-service instances would share the work and committed offsets
 * survive restarts.
 *
 *  - Duplicates are dropped by outbox id (the outbox relay is at-least-once).
 *  - Events older than NOTIFY_MAX_EVENT_AGE_MS are not pushed: they only tell a
 *    live UI to refresh and are stale by then (e.g. after a long outage).
 *  - If Kafka is unreachable the consumer keeps retrying; the events wait in
 *    Kafka (and, before that, in each service's outbox).
 */
import { getKafka, ensureTopics, ALL_EVENT_TOPICS } from '@ugs/shared/events/kafka.js';
import { broadcastEvent as pushToClients } from '../config/websocket.js';

const GROUP_ID = process.env.KAFKA_CONSUMER_GROUP || 'notification-service';
const MAX_EVENT_AGE_MS = Number(process.env.NOTIFY_MAX_EVENT_AGE_MS) || 60 * 60 * 1000;
const RESTART_DELAY_MS = 5000;
const DEDUPE_WINDOW = 10000;

let consumer = null;
let running = false;
let restartTimer = null;
const seen = new Set();
const stats = { connected: false, consumed: 0, delivered: 0, duplicates: 0, stale: 0, lastEventAt: null, lastError: null };

function remember(key) {
  seen.add(key);
  if (seen.size > DEDUPE_WINDOW) seen.delete(seen.values().next().value);
}

async function handleMessage({ message }) {
  stats.consumed += 1;
  let event;
  try {
    event = JSON.parse(message.value.toString());
  } catch {
    return; // not one of ours
  }
  const key = `${event.source}:${event.id}`;
  if (seen.has(key)) {
    stats.duplicates += 1;
    return;
  }
  remember(key);
  if (Date.now() - new Date(event.createdAt).getTime() > MAX_EVENT_AGE_MS) {
    stats.stale += 1;
    return;
  }
  pushToClients(event.type, event.payload || {});
  stats.delivered += 1;
  stats.lastEventAt = new Date().toISOString();
}

async function connectAndRun() {
  if (!running) return;
  try {
    await ensureTopics(ALL_EVENT_TOPICS);
    // Short session: after a broker restart the group is re-formed in ~10 s instead of 30 s
    consumer = getKafka().consumer({ groupId: GROUP_ID, sessionTimeout: 10000, heartbeatInterval: 1000, rebalanceTimeout: 10000 });
    consumer.on(consumer.events.CRASH, ({ payload }) => {
      stats.connected = false;
      stats.lastError = payload?.error?.message || 'consumer crashed';
      if (!payload?.restart) scheduleRestart(); // kafkajs restarts by itself when it can
    });
    consumer.on(consumer.events.GROUP_JOIN, () => {
      stats.connected = true;
      stats.lastError = null;
    });
    consumer.on(consumer.events.DISCONNECT, () => {
      stats.connected = false;
    });
    await consumer.connect();
    // fromBeginning only applies the first time the group starts; afterwards committed offsets are used
    await consumer.subscribe({ topics: ALL_EVENT_TOPICS, fromBeginning: true });
    await consumer.run({ eachMessage: handleMessage });
    console.log(`[EventConsumer] Consuming ${ALL_EVENT_TOPICS.length} topics as group "${GROUP_ID}"`);
  } catch (err) {
    stats.connected = false;
    stats.lastError = err.message;
    console.warn(`[EventConsumer] Kafka not available (retrying in ${RESTART_DELAY_MS / 1000}s): ${err.message}`);
    scheduleRestart();
  }
}

function scheduleRestart() {
  if (!running || restartTimer) return;
  restartTimer = setTimeout(async () => {
    restartTimer = null;
    const old = consumer;
    consumer = null;
    if (old) await old.disconnect().catch(() => {});
    connectAndRun();
  }, RESTART_DELAY_MS);
}

export function startEventConsumer() {
  if (running) return;
  running = true;
  connectAndRun();
}

export async function stopEventConsumer() {
  running = false;
  clearTimeout(restartTimer);
  restartTimer = null;
  if (consumer) await consumer.disconnect().catch(() => {});
  consumer = null;
}

export function getEventConsumerStatus() {
  return { groupId: GROUP_ID, topics: ALL_EVENT_TOPICS.length, ...stats };
}
