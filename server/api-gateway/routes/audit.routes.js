import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// audit-service (port 5009)
// Immutable audit trail
// ==========================================
const router = Router();
const proxy = proxyTo('audit', config.SERVICES.AUDIT);

router.use(['/audit'], proxy);

export default router;
