import { startService } from '@ugs/shared/bootstrap/startService.js';
import app from './app.js';
import { initWebSocketServer } from './config/websocket.js';

startService({ name: 'notification', app, onListening: initWebSocketServer });
