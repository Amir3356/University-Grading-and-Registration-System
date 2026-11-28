import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// withdrawal-service (port 5005)
// Withdrawal requests and clearances
// ==========================================
const router = Router();
const proxy = proxyTo('withdrawal', config.SERVICES.WITHDRAWAL);

router.use(['/withdrawal-requests', '/student/withdrawal-requests'], proxy);

export default router;
