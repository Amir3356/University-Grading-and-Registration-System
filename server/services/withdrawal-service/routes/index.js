import { Router } from 'express';
import { adminWithdrawalRouter, studentWithdrawalRouter } from './withdrawalRoutes.js';

/** Public API of the withdrawal-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/withdrawal-requests', adminWithdrawalRouter);
apiRouter.use('/student/withdrawal-requests', studentWithdrawalRouter);

export default apiRouter;
