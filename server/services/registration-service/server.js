import { startService } from '@ugs/shared/bootstrap/startService.js';
import app from './app.js';

startService({ name: 'registration', app });
