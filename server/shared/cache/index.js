/**
 * Redis cache (cache-aside), shared by every service.
 *
 *   REDIS_URL           redis://redis:6379 in Docker, redis://127.0.0.1:6381 locally
 *   CACHE_ENABLED       "false" turns caching off (every read goes to PostgreSQL)
 *   CACHE_TTL_SECONDS   default expiry, a safety net on top of explicit invalidation (600)
 *
 * Keys are namespaced `ugs:<namespace>:<name>`. Each service caches data it owns
 * and invalidates its namespace when it changes that data.
 *
 * Fail-open: if Redis is down or slow, cached() simply calls the loader, so the
 * system keeps working against PostgreSQL. Invalidations that could not reach
 * Redis are not lost: when Redis comes back, this process clears its
 * namespaces before using the cache again.
 *
 * Values travel as JSON, so Date values come back as ISO strings (the same form
 * they have in API responses).
 */
import '../config/env.js';
import Redis from 'ioredis';

const ENABLED = process.env.CACHE_ENABLED !== 'false';
const DEFAULT_TTL = Number(process.env.CACHE_TTL_SECONDS) || 600;
const PREFIX = 'ugs:';

let client = null;
let everReady = false; // has this process's connection ever been ready?
let needsResync = false; // an invalidation is pending: bypass the cache until it succeeds
const touchedNamespaces = new Set();
const pendingPatterns = new Set();
let retryTimer = null;
const stats = { hits: 0, misses: 0, errors: 0, invalidations: 0 };

function getClient() {
  if (!ENABLED) return null;
  if (client) return client;

  client = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6381', {
    connectionName: `ugs-${process.env.UGS_SERVICE_NAME || 'client'}`,
    connectTimeout: 2000,
    commandTimeout: 500, // a slow cache must never slow down requests
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false, // fail immediately while disconnected
    retryStrategy: (times) => Math.min(times * 500, 5000),
  });

  let wasDown = false;
  client.on('ready', async () => {
    everReady = true;
    if (wasDown || needsResync) {
      // Clear what this process caches, in case an invalidation was missed while Redis was down
      try {
        for (const ns of touchedNamespaces) await deleteByPattern(`${PREFIX}${ns}:*`);
        for (const pattern of [...pendingPatterns]) {
          await deleteByPattern(pattern);
          pendingPatterns.delete(pattern);
        }
        needsResync = false;
      } catch {
        schedulePendingRetry();
      }
      console.log('[Cache] Redis reconnected; local namespaces cleared');
    }
    wasDown = false;
  });
  client.on('error', (err) => {
    if (!wasDown) console.warn(`[Cache] Redis unavailable, reading from PostgreSQL directly: ${err.message}`);
    wasDown = true;
  });
  client.on('end', () => {
    wasDown = true;
  });
  return client;
}

function ready() {
  const c = getClient();
  return c && c.status === 'ready' ? c : null;
}

/** Retry failed invalidations until they reach Redis; the cache is bypassed meanwhile. */
function schedulePendingRetry() {
  if (retryTimer) return;
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    try {
      for (const pattern of [...pendingPatterns]) {
        await deleteByPattern(pattern);
        pendingPatterns.delete(pattern);
      }
      needsResync = false;
    } catch {
      schedulePendingRetry();
    }
  }, 2000);
  retryTimer.unref?.();
}

/**
 * Invalidations may wait briefly for this process's FIRST connection (a fresh
 * process such as the seed script). During a later outage they fail fast and are
 * retried in the background, so requests are never slowed down by Redis.
 */
async function readyForWrite(timeoutMs = 2000) {
  const c = getClient();
  if (!c) return null;
  if (c.status === 'ready') return c;
  if (everReady || !['connecting', 'connect', 'wait'].includes(c.status)) return null;
  if (c.status === 'wait') c.connect().catch(() => {});
  await new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      c.off('ready', done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    c.once('ready', done);
  });
  return c.status === 'ready' ? c : null;
}

async function deleteByPattern(pattern) {
  const c = await readyForWrite();
  if (!c) throw new Error('Redis not ready');
  let cursor = '0';
  let removed = 0;
  do {
    const [next, keys] = await c.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    cursor = next;
    if (keys.length) removed += await c.del(...keys);
  } while (cursor !== '0');
  return removed;
}

/**
 * Cache-aside read.
 * @template T
 * @param {string} namespace  owner's namespace, e.g. 'grading'
 * @param {string} name       key within the namespace, e.g. 'grade-scale'
 * @param {() => Promise<T>} loader  reads the value from PostgreSQL on a miss
 * @param {number} [ttlSeconds]
 * @returns {Promise<T>}
 */
export async function cached(namespace, name, loader, ttlSeconds = DEFAULT_TTL) {
  touchedNamespaces.add(namespace);
  const c = ready();
  if (!c || needsResync) return loader();

  const key = `${PREFIX}${namespace}:${name}`;
  try {
    const hit = await c.get(key);
    if (hit !== null) {
      stats.hits += 1;
      return JSON.parse(hit);
    }
  } catch {
    stats.errors += 1;
    return loader();
  }

  stats.misses += 1;
  const value = await loader();
  if (value !== undefined) {
    c.set(key, JSON.stringify(value), 'EX', ttlSeconds).catch(() => {
      stats.errors += 1;
    });
    return JSON.parse(JSON.stringify(value)); // same shape as a cache hit
  }
  return value;
}

/**
 * Remove every cached key in the given namespaces (call after changing the data).
 * Never throws; if Redis is unreachable the namespaces are cleared on reconnect.
 * @param {...string} namespaces  e.g. 'grading', or 'academic:lookups' for a sub-namespace
 */
export async function invalidate(...namespaces) {
  for (const ns of namespaces) touchedNamespaces.add(ns.split(':')[0]);
  if (!ENABLED) return;
  const patterns = namespaces.map((ns) => `${PREFIX}${ns}:*`);
  try {
    for (const pattern of patterns) await deleteByPattern(pattern);
    stats.invalidations += 1;
  } catch {
    stats.errors += 1;
    for (const pattern of patterns) pendingPatterns.add(pattern);
    needsResync = true; // bypass the cache until the invalidation succeeds
    schedulePendingRetry();
  }
}

/** Remove every UGS key (e.g. after the demo data is reset). */
export async function invalidateAll() {
  if (!ENABLED) return;
  try {
    await deleteByPattern(`${PREFIX}*`);
    stats.invalidations += 1;
  } catch {
    stats.errors += 1;
    pendingPatterns.add(`${PREFIX}*`);
    needsResync = true;
    schedulePendingRetry();
  }
}

export function getCacheStatus() {
  const c = ENABLED ? getClient() : null;
  return { enabled: ENABLED, connected: Boolean(c && c.status === 'ready'), bypassed: needsResync, ...stats };
}

export async function closeCache() {
  if (!client) return;
  // Short-lived processes (seed, scripts): try once more to apply pending invalidations
  if (pendingPatterns.size) {
    try {
      for (const pattern of [...pendingPatterns]) {
        await deleteByPattern(pattern);
        pendingPatterns.delete(pattern);
      }
    } catch {
      console.warn('[Cache] Could not apply pending invalidations before closing; cached values expire within their TTL');
    }
  }
  clearTimeout(retryTimer);
  retryTimer = null;
  await client.quit().catch(() => client.disconnect());
  client = null;
}
