import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// registration-service (port 5003)
// Registration periods and semester registrations
// ==========================================
const router = Router();
const proxy = proxyTo('registration', config.SERVICES.REGISTRATION);

router.use(['/registration-periods', '/semester-registrations', '/student/registrations'], proxy);

export default router;
