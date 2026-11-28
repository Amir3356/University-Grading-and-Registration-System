/** JSON 404 for any path no route claims (including /internal/*, which is never exposed). */
export default function notFoundHandler(req, res) {
  res.status(404).json({
    error: { kind: 'not_found', message: `Route ${req.method} ${req.originalUrl} not found.`, fieldErrors: null },
  });
}
