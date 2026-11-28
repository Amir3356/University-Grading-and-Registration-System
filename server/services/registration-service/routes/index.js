import { Router } from 'express';
import { periodRouter, semesterRegRouter, studentRegRouter } from './registrationRoutes.js';

/** Public API of the registration-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/registration-periods', periodRouter);
apiRouter.use('/semester-registrations', semesterRegRouter);
apiRouter.use('/student/registrations', studentRegRouter);

export default apiRouter;
