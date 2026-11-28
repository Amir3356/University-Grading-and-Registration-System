import { Router } from 'express';
import { adminComplaintRouter, studentComplaintRouter, teacherComplaintRouter } from './complaintRoutes.js';

/** Public API of the complaint-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/student/complaints', studentComplaintRouter);
apiRouter.use('/teacher/complaints', teacherComplaintRouter);
apiRouter.use('/complaints', adminComplaintRouter);

export default apiRouter;
