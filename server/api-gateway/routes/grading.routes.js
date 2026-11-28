import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// grading-service (port 5004)
// Offerings, assessments, gradebook, submissions, grading policies, settings
// ==========================================
const router = Router();
const proxy = proxyTo('grading', config.SERVICES.GRADING);

router.use(['/offerings', '/assessments', '/grade-submissions', '/grading', '/settings', '/system'], proxy);

export default router;
