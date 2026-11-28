import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// identity-service (port 5001)
// Authentication, users, students, teachers
// ==========================================
const router = Router();
const proxy = proxyTo('identity', config.SERVICES.IDENTITY);

router.use(['/auth', '/users', '/students', '/teachers'], proxy);

export default router;
