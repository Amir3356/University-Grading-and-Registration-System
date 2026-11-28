import { createServiceApp } from '@ugs/shared/bootstrap/createServiceApp.js';
import apiRouter from './routes/index.js';
import { rpcHandlers } from './routes/internalRoutes.js';

const app = createServiceApp({
  name: 'academic',
  apiRouter,
  rpc: rpcHandlers,
});

export default app;
