/**
 * Starts every microservice and the api-gateway Node app as child processes,
 * prefixing each line of output with the process name. nginx (the public
 * entry point on :5000) runs separately: `npm run gateway` (Docker, host network).
 *
 *   node scripts/run-all.js            # production-style start
 *   node scripts/run-all.js --watch    # restart a process when its files change
 *
 * In production, run each service as its own process/container instead.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICES } from '@ugs/shared/config/services.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');

const COLORS = [31, 32, 33, 34, 35, 36, 91, 92, 93, 94, 95, 96];
const processes = [
  ...Object.keys(SERVICES).map((name) => ({ name: `${name}-service`, cwd: path.join(root, 'services', `${name}-service`) })),
  { name: 'api-gateway', cwd: path.join(root, 'api-gateway') },
];
const width = Math.max(...processes.map((p) => p.name.length));
const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, out, prefix) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) out.write(`${prefix} ${line}\n`);
  });
  stream.on('end', () => buffer && out.write(`${prefix} ${buffer}\n`));
}

processes.forEach((proc, i) => {
  const prefix = `\x1b[${COLORS[i % COLORS.length]}m${proc.name.padEnd(width)} |\x1b[0m`;
  const args = watch ? ['--watch', '--watch-path=.', '--watch-path=../../shared', 'server.js'] : ['server.js'];
  if (watch && proc.name === 'api-gateway') args.splice(2, 1);
  const child = spawn(process.execPath, args, { cwd: proc.cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  pipeWithPrefix(child.stdout, process.stdout, prefix);
  pipeWithPrefix(child.stderr, process.stderr, prefix);
  child.on('exit', (code, signal) => {
    if (!shuttingDown) console.error(`${prefix} exited (${signal || `code ${code}`})`);
  });
  children.push(child);
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill(signal);
  setTimeout(() => process.exit(0), 6000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
