import express from 'express';
import routes from './routes/index.js';
import { getHealth, getLiveness } from './controllers/health.controller.js';
import { requestLogger, notFoundHandler, errorHandler } from './middleware/index.js';

const app = express();

// Requests arrive from nginx; use its X-Forwarded-For for req.ip
app.set('trust proxy', 'loopback, linklocal, uniquelocal');
app.disable('x-powered-by');

// 1. Request logging + X-Request-ID
app.use(requestLogger);

// 2. Health: gateway + every service, and liveness for the container check
app.get('/health', getHealth);
app.get('/live', getLiveness);

// 3. Microservice routes (bodies are streamed, never parsed here)
app.use(routes);

// 4. 404 + error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
