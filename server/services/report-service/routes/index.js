import { Router } from 'express';
import { reportRouter, studentReportRouter } from './reportRoutes.js';
import { teacherRouter as teacherWorkspaceRouter, studentWorkspaceRouter } from './workspaceRoutes.js';

/** Public API of the report-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/students', studentReportRouter);
apiRouter.use('/teacher', teacherWorkspaceRouter);
apiRouter.use('/student', studentWorkspaceRouter);
apiRouter.use('/reports', reportRouter);

export default apiRouter;
