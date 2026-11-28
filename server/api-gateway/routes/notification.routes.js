import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// notification-service (port 5007)
// Notifications and announcements (WebSocket /ws is handled in server.js)
// ==========================================
const router = Router();
const proxy = proxyTo('notification', config.SERVICES.NOTIFICATION);

router.use(['/notifications', '/announcements'], proxy);

export default router;
