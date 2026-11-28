import { Router } from 'express';
import identityRoutes from './identity.routes.js';
import academicRoutes from './academic.routes.js';
import registrationRoutes from './registration.routes.js';
import gradingRoutes from './grading.routes.js';
import withdrawalRoutes from './withdrawal.routes.js';
import complaintRoutes from './complaint.routes.js';
import notificationRoutes from './notification.routes.js';
import reportRoutes from './report.routes.js';
import auditRoutes from './audit.routes.js';

const router = Router();

// Mount order matters: a path goes to the first router that claims it.
//  - complaint / registration / withdrawal claim /student/... and /teacher/... sub-paths
//    before report-service claims the rest of /student and /teacher
//  - report-service claims /students/:id/transcript|performance before identity-service claims /students
router.use('/api/v1', complaintRoutes);
router.use('/api/v1', registrationRoutes);
router.use('/api/v1', withdrawalRoutes);
router.use('/api/v1', reportRoutes);
router.use('/api/v1', identityRoutes);
router.use('/api/v1', academicRoutes);
router.use('/api/v1', gradingRoutes);
router.use('/api/v1', notificationRoutes);
router.use('/api/v1', auditRoutes);

export default router;
