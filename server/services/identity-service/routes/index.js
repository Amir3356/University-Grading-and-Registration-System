import { Router } from 'express';
import authRoutes from './authRoutes.js';
import { userRouter, studentRouter, teacherRouter } from './userRoutes.js';

/** Public API of the identity-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRouter);
apiRouter.use('/students', studentRouter);
apiRouter.use('/teachers', teacherRouter);

export default apiRouter;
