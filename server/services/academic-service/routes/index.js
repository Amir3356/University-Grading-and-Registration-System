import { Router } from 'express';
import { departmentRouter, programRouter, courseRouter, calendarRouter, yearRouter, semesterRouter } from './academicRoutes.js';
import lookupRoutes from './lookupRoutes.js';

/** Public API of the academic-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/lookups', lookupRoutes);
apiRouter.use('/departments', departmentRouter);
apiRouter.use('/programs', programRouter);
apiRouter.use('/courses', courseRouter);
apiRouter.use('/academic-calendar', calendarRouter);
apiRouter.use('/academic-years', yearRouter);
apiRouter.use('/semesters', semesterRouter);

export default apiRouter;
