import { Router } from 'express';
import config from '../config/index.js';
import { proxyTo } from '../controllers/proxy.controller.js';

// ==========================================
// report-service (port 5008)
// Reports, transcripts, teacher/student workspaces
// ==========================================
const router = Router();
const proxy = proxyTo('report', config.SERVICES.REPORT);

// Transcript/performance live under /students (identity-service's prefix), so they are matched here first
router.all(['/students/:id/transcript', '/students/:id/performance'], proxy);

router.use(['/reports', '/teacher', '/student'], proxy);

export default router;
