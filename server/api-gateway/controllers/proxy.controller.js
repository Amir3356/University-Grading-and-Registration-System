/**
 * Proxy controller: streams a request to a microservice and streams the
 * response back. The body is never parsed by the gateway.
 */
import http from 'node:http';
import config from '../config/index.js';

// Own keep-alive agent: Node's global agent would close any socket idle for 5 s,
// cutting off slow (but healthy) responses before PROXY_TIMEOUT_MS.
const agent = new http.Agent({ keepAlive: true, maxSockets: 512, timeout: config.PROXY_TIMEOUT_MS });

const HOP_BY_HOP = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'te', 'trailer', 'upgrade'];

export function forwardedHeaders(req, { keepUpgrade = false } = {}) {
  const headers = { ...req.headers };
  if (!keepUpgrade) for (const h of HOP_BY_HOP) delete headers[h];

  const clientIp = req.socket.remoteAddress || '';
  headers['x-forwarded-for'] = headers['x-forwarded-for'] ? `${headers['x-forwarded-for']}, ${clientIp}` : clientIp;
  headers['x-forwarded-proto'] = headers['x-forwarded-proto'] || 'http';
  if (req.headers.host) headers['x-forwarded-host'] = headers['x-forwarded-host'] || req.headers.host;
  // The service-to-service secret is never accepted from outside
  delete headers['x-internal-key'];
  return headers;
}

function sendUnavailable(res, service, status) {
  if (res.headersSent) return res.destroy();
  res.status(status).json({
    error: {
      kind: 'service_unavailable',
      message: `The ${service} service is currently unavailable. Please try again shortly.`,
      fieldErrors: null,
    },
  });
}

/**
 * @param {string} service  name used in logs and error messages
 * @param {string} target   base URL of the service (from config.SERVICES)
 */
export function proxyTo(service, target) {
  const url = new URL(target);

  return (req, res) => {
    const upstream = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        method: req.method,
        path: req.originalUrl,
        headers: forwardedHeaders(req),
        agent,
      },
      (upRes) => {
        const headers = { ...upRes.headers };
        for (const h of HOP_BY_HOP) delete headers[h];
        res.writeHead(upRes.statusCode || 502, headers);
        upRes.pipe(res);
      }
    );

    // A stopped container's address never answers, so fail fast (503) if the
    // connection is not established within CONNECT_TIMEOUT_MS.
    const connectTimer = setTimeout(() => upstream.destroy(new Error('connect timeout')), config.CONNECT_TIMEOUT_MS);
    upstream.on('socket', (socket) => {
      if (!socket.connecting) return clearTimeout(connectTimer); // reused keep-alive socket
      socket.once('connect', () => clearTimeout(connectTimer));
    });

    upstream.setTimeout(config.PROXY_TIMEOUT_MS, () => upstream.destroy(new Error('upstream timeout')));
    upstream.on('error', (err) => {
      clearTimeout(connectTimer);
      console.error(`[api-gateway] ${service}: ${req.method} ${req.originalUrl} failed: ${err.message}`);
      sendUnavailable(res, service, err.message === 'upstream timeout' ? 504 : 503);
    });
    upstream.on('close', () => clearTimeout(connectTimer));

    req.on('aborted', () => upstream.destroy());
    req.pipe(upstream);
  };
}
