/** Last-resort JSON error handler for the gateway itself. */
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, next) {
  console.error('[api-gateway] Unhandled error:', err);
  if (res.headersSent) return res.destroy();
  res.status(500).json({
    error: { kind: 'server_error', message: 'API gateway error.', fieldErrors: null },
  });
}
