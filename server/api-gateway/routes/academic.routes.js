import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// academic-service (port 5002)
// Departments, programs, courses, calendar, lookups
// ==========================================
const router = Router();
const proxy = proxyTo('academic', config.SERVICES.ACADEMIC);

router.use(['/lookups', '/departments', '/programs', '/courses', '/academic-calendar', '/academic-years', '/semesters'], proxy);

export default router;
