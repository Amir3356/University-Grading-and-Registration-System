import { Router } from 'express';
import auditRoutes from './auditRoutes.js';

/** Public API of the audit-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/audit', auditRoutes);

export default apiRouter;
