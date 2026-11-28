import { createServiceApp } from '@ugs/shared/bootstrap/createServiceApp.js';
import apiRouter from './routes/index.js';

const app = createServiceApp({
  name: 'audit',
  apiRouter,
});

export default app;
