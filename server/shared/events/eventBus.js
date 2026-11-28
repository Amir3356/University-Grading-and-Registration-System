/**
 * Event bus client.
 *
 * In the monolith, controllers called broadcastEvent() which wrote straight
 * to the in-process WebSocket server. The WebSocket server now lives in the
 * notification-service, so every other service publishes events to it over
 * HTTP. The signature is unchanged: fire-and-forget, never throws.
 */
import { serviceUrl, internalApiKey } from '../config/services.js';

const PUBLISH_TIMEOUT_MS = 3000;

/**
 * Publish a real-time event to every connected WebSocket client.
 * @param {string} type
 * @param {object} payload
 */
export function broadcastEvent(type, payload = {}) {
  let body;
  try {
    body = JSON.stringify({ type, payload });
  } catch (err) {
    console.warn(`[EventBus] Could not serialise event ${type}:`, err.message);
    return;
  }

  fetch(`${serviceUrl('notification')}/internal/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-internal-key': internalApiKey() },
    body,
    signal: AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
  })
    .then((res) => {
      if (!res.ok) console.warn(`[EventBus] notification-service rejected ${type} (HTTP ${res.status})`);
    })
    .catch((err) => {
      console.warn(`[EventBus] Could not publish ${type}:`, err.message);
    });
}
