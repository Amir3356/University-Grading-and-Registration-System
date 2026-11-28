/**
 * Service registry.
 *
 * Every microservice has a default port; each one can be overridden with
 *   <NAME>_SERVICE_PORT  – port the service listens on
 *   <NAME>_SERVICE_URL   – base URL other processes use to reach it
 * e.g. GRADING_SERVICE_PORT=6004, GRADING_SERVICE_URL=http://grading:6004
 */
import './env.js';

export const SERVICES = {
  identity: { port: 5001, description: 'Authentication, users, students, teachers' },
  academic: { port: 5002, description: 'Departments, programs, courses, calendar, lookups' },
  registration: { port: 5003, description: 'Registration periods and semester registrations' },
  grading: { port: 5004, description: 'Offerings, enrollments, assessments, gradebook, submissions, policies' },
  withdrawal: { port: 5005, description: 'Withdrawal requests and clearances' },
  complaint: { port: 5006, description: 'Academic grievances and complaints' },
  notification: { port: 5007, description: 'Notifications, announcements, WebSocket real-time events' },
  report: { port: 5008, description: 'Reports, transcripts, teacher/student workspaces' },
  audit: { port: 5009, description: 'Immutable audit trail' },
};

const envKey = (name, suffix) => `${name.toUpperCase()}_SERVICE_${suffix}`;

function assertKnown(name) {
  if (!SERVICES[name]) throw new Error(`Unknown service "${name}"`);
}

export function servicePort(name) {
  assertKnown(name);
  return Number(process.env[envKey(name, 'PORT')]) || SERVICES[name].port;
}

export function serviceUrl(name) {
  assertKnown(name);
  const url = process.env[envKey(name, 'URL')] || `http://127.0.0.1:${servicePort(name)}`;
  return url.replace(/\/+$/, '');
}

/** Shared secret for service-to-service calls (/internal/*). Never exposed through the gateway. */
export function internalApiKey() {
  const key = process.env.INTERNAL_API_KEY;
  if (!key && process.env.NODE_ENV === 'production') {
    throw new Error('INTERNAL_API_KEY must be set in production.');
  }
  return key || 'ugs-dev-internal-key';
}
