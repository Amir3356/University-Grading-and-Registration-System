import { startService } from '@ugs/shared/bootstrap/startService.js';
import app from './app.js';
import { initWebSocketServer } from './config/websocket.js';
import { startEventConsumer, stopEventConsumer } from './services/eventConsumer.js';

startService({
  name: 'notification',
  app,
  onListening(server) {
    initWebSocketServer(server);
    // Kafka -> WebSocket clients
    startEventConsumer();
  },
  onShutdown: stopEventConsumer,
});
