import { createServiceApp } from '@ugs/shared/bootstrap/createServiceApp.js';
import apiRouter from './routes/index.js';

const app = createServiceApp({
  name: 'complaint',
  apiRouter,
});

export default app;
