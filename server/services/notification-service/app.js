import { createServiceApp } from '@ugs/shared/bootstrap/createServiceApp.js';
import { getPoolStatus } from '@ugs/shared/config/database.js';
import { getOutboxRelayStatus } from '@ugs/shared/events/outboxRelay.js';
import { getCacheStatus } from '@ugs/shared/cache/index.js';
import apiRouter from './routes/index.js';
import { getEventConsumerStatus } from './services/eventConsumer.js';

const app = createServiceApp({
  name: 'notification',
  apiRouter,
  configure(app) {
    // Health including the Kafka consumer (registered before the generic /health)
    app.get('/health', async (req, res) => {
      res.status(200).json({
        service: 'notification',
        status: 'healthy',
        pool: getPoolStatus(),
        kafkaConsumer: getEventConsumerStatus(),
        outbox: await getOutboxRelayStatus(),
        cache: getCacheStatus(),
        timestamp: new Date().toISOString(),
      });
    });
  },
});

export default app;
