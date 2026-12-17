/**
 * UI copy read from the active experience pack, so specs find elements by the same text the
 * app renders. Changing wording in the pack does not break the suite.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACK_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  // The default base pack (an event with no experience of its own uses it).
  '../../../frontend-v2/src/experience/break-the-bot',
);

function load<T>(module: string): T {
  return JSON.parse(readFileSync(join(PACK_DIR, `${module}.json`), 'utf8')) as T;
}

type Ui = {
  login: Record<string, string>;
  dashboard: Record<string, string> & { metrics: Record<string, string> };
  tier: Record<string, string>;
  leaderboard: Record<string, string>;
  profile: Record<string, string>;
  badges: Record<string, { name: string; description: string }>;
};

export const ui = load<Ui>('ui');
export const terminology = load<Record<string, string>>('terminology');

/** Same substitution rule as the app's formatTemplate. */
export function format(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}
