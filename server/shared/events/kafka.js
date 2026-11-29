/**
 * Kafka client shared by every service.
 *
 *   KAFKA_BROKERS     comma-separated brokers (Docker: kafka:9092, local: 127.0.0.1:9094)
 *
 * Topics: one per producing service, `ugs.<service>.events`, single partition so
 * each service's events keep their order. Messages carry the outbox row id, so
 * consumers can drop duplicates (the outbox gives at-least-once delivery).
 */
import '../config/env.js';
import { Kafka, logLevel } from 'kafkajs';
import { SERVICES } from '../config/services.js';

process.env.KAFKAJS_NO_PARTITIONER_WARNING = '1';

export const KAFKA_BROKERS = (process.env.KAFKA_BROKERS || '127.0.0.1:9094')
  .split(',')
  .map((b) => b.trim())
  .filter(Boolean);

export const topicFor = (service) => `ugs.${service}.events`;
export const ALL_EVENT_TOPICS = Object.keys(SERVICES).map(topicFor);

let kafka = null;
export function getKafka() {
  if (!kafka) {
    kafka = new Kafka({
      clientId: `ugs-${process.env.UGS_SERVICE_NAME || 'client'}`,
      brokers: KAFKA_BROKERS,
      logLevel: logLevel.WARN,
      connectionTimeout: 3000,
      requestTimeout: 10000,
      // Few internal retries: the outbox relay has its own backoff and nothing is lost meanwhile
      retry: { initialRetryTime: 300, retries: 2 },
    });
  }
  return kafka;
}

/** Create topics if they do not exist yet (idempotent). */
export async function ensureTopics(topics) {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    const existing = new Set(await admin.listTopics());
    const missing = topics.filter((t) => !existing.has(t));
    if (missing.length) {
      await admin.createTopics({
        waitForLeaders: true,
        topics: missing.map((topic) => ({ topic, numPartitions: 1, replicationFactor: 1 })),
      });
    }
  } finally {
    await admin.disconnect();
  }
}

let producer = null;
let producerReady = null;

/** Idempotent producer, acks from all in-sync replicas. Reconnects lazily after a failure. */
export async function getProducer() {
  if (producer && producerReady) {
    await producerReady;
    return producer;
  }
  producer = getKafka().producer({ idempotent: true, maxInFlightRequests: 1, allowAutoTopicCreation: false });
  producerReady = producer.connect();
  try {
    await producerReady;
  } catch (err) {
    producer = null;
    producerReady = null;
    throw err;
  }
  return producer;
}

export async function resetProducer() {
  const p = producer;
  producer = null;
  producerReady = null;
  if (p) await p.disconnect().catch(() => {});
}
