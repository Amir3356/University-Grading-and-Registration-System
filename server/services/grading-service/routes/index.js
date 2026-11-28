import { Router } from 'express';
import offeringRoutes from './offeringRoutes.js';
import assessmentRoutes from './assessmentRoutes.js';
import submissionRoutes from './submissionRoutes.js';
import gradingRoutes from './gradingRoutes.js';
import { settingsRouter, systemRouter } from './settingsRoutes.js';

/** Public API of the grading-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/offerings', offeringRoutes);
apiRouter.use('/assessments', assessmentRoutes);
apiRouter.use('/grade-submissions', submissionRoutes);
apiRouter.use('/grading', gradingRoutes);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/system', systemRouter);

export default apiRouter;
