/**
 * Where the E2E stack listens and the credentials it is seeded with.
 * Values match tests/e2e/docker-compose.e2e.yml. Override the URLs with environment
 * variables to point the suite at a stack started some other way.
 */
export const FRONTEND_URL = process.env.E2E_FRONTEND_URL ?? 'http://localhost:13001';
export const BACKEND_URL = process.env.E2E_BACKEND_URL ?? 'http://localhost:18000';
export const API_URL = `${BACKEND_URL}/api/v1`;

export const ADMIN_USERNAME = 'admin';
export const ADMIN_PASSWORD = 'E2E-Admin-Pass-1!';

/** Set to "1" when the stack is already running (e.g. started by CI). */
export const MANAGE_STACK = process.env.E2E_SKIP_STACK !== '1';
