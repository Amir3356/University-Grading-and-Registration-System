import { createServiceApp } from '@ugs/shared/bootstrap/createServiceApp.js';
import apiRouter from './routes/index.js';
import { requireInternalKey } from './middleware/index.js';
import { broadcastEvent } from './config/websocket.js';

const app = createServiceApp({
  name: 'notification',
  apiRouter,
  configure(app) {
    // Event bus endpoint: other services publish real-time events here (see @ugs/shared/events/eventBus.js).
    app.post('/internal/events', requireInternalKey, (req, res) => {
      const { type, payload } = req.body || {};
      if (!type || typeof type !== 'string') {
        return res.status(422).json({ error: { kind: 'validation', message: 'Event "type" is required.' } });
      }
      broadcastEvent(type, payload || {});
      res.status(202).json({ accepted: true });
    });
  },
});

export default app;
