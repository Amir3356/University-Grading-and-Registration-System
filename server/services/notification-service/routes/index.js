import { Router } from 'express';
import { notificationRouter, announcementRouter } from './notificationRoutes.js';

/** Public API of the notification-service, mounted by app.js at /api/v1 (same paths as the monolith). */
const apiRouter = Router();

apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/announcements', announcementRouter);

export default apiRouter;
