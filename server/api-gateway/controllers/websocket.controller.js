/**
 * WebSocket controller: forwards /ws upgrade requests to notification-service.
 */
import http from 'node:http';
import config from '../config/index.js';
import { forwardedHeaders } from './proxy.controller.js';

export const WS_PATH = '/ws';

export function handleUpgrade(req, socket, head) {
  const path = (req.url || '').split('?')[0];
  if (path !== WS_PATH && !path.startsWith(`${WS_PATH}/`)) {
    socket.destroy();
    return;
  }

  const url = new URL(config.SERVICES.NOTIFICATION);
  const upstream = http.request({
    hostname: url.hostname,
    port: url.port,
    method: req.method,
    path: req.url,
    headers: forwardedHeaders(req, { keepUpgrade: true }),
  });

  upstream.on('upgrade', (upRes, upSocket, upHead) => {
    const lines = [`HTTP/1.1 ${upRes.statusCode} ${upRes.statusMessage}`];
    for (let i = 0; i < upRes.rawHeaders.length; i += 2) lines.push(`${upRes.rawHeaders[i]}: ${upRes.rawHeaders[i + 1]}`);
    socket.write(`${lines.join('\r\n')}\r\n\r\n`);
    if (upHead?.length) socket.write(upHead);
    if (head?.length) upSocket.write(head);

    upSocket.pipe(socket).pipe(upSocket);
    upSocket.on('error', () => socket.destroy());
    socket.on('error', () => upSocket.destroy());
    upSocket.on('close', () => socket.destroy());
    socket.on('close', () => upSocket.destroy());
  });

  upstream.on('response', (upRes) => socket.end(`HTTP/1.1 ${upRes.statusCode} ${upRes.statusMessage}\r\n\r\n`));
  upstream.on('error', (err) => {
    console.error(`[api-gateway] notification: WebSocket upgrade failed: ${err.message}`);
    socket.destroy();
  });
  upstream.end();
}
