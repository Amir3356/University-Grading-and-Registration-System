/**
 * Loads environment variables for the current process (gateway or a service).
 *
 * Precedence (first value wins, dotenv never overrides):
 *   1. real environment variables (Docker `environment:` / `env_file:`, systemd, CI)
 *   2. <process working dir>/.env   – the service's own .env (services/<name>-service/.env)
 *   3. server/.env                  – optional shared fallback for local development
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(process.cwd(), '.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
