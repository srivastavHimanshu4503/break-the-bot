/**
 * Global setup / teardown: start the isolated E2E stack before the suite and remove it
 * (including its volumes) afterwards. Skipped when E2E_SKIP_STACK=1.
 */
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MANAGE_STACK } from './env';

const E2E_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMPOSE = ['compose', '-f', join(E2E_DIR, 'docker-compose.e2e.yml'), '-p', 'btb-e2e'];

function docker(args: string[]): void {
  execFileSync('docker', [...COMPOSE, ...args], { stdio: 'inherit', cwd: E2E_DIR });
}

export function startStack(): void {
  if (!MANAGE_STACK) return;
  // Start from nothing: a previous aborted run may have left containers behind.
  docker(['down', '-v', '--remove-orphans']);
  docker(['up', '-d', '--build', '--wait', '--wait-timeout', '300']);
}

export function stopStack(): void {
  if (!MANAGE_STACK || process.env.E2E_KEEP_STACK === '1') return;
  docker(['down', '-v', '--remove-orphans']);
}
