import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// complaint-service (port 5006)
// Academic grievances and complaints
// ==========================================
const router = Router();
const proxy = proxyTo('complaint', config.SERVICES.COMPLAINT);

router.use(['/complaints', '/student/complaints', '/teacher/complaints'], proxy);

export default router;
