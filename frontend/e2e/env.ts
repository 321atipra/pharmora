import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Shared settings for the e2e tests. */
export const API_URL = process.env['E2E_API_URL'] ?? 'http://localhost:3000/api';
export const E2E_USER = process.env['E2E_USER'] ?? 'admin@pharmora.in';

/** SEED_ADMIN_PASSWORD from the local backend/.env (git-ignored), if present. */
function seedPassword(): string | undefined {
  const file = join(process.cwd(), '..', 'backend', '.env');
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith('SEED_ADMIN_PASSWORD='));
  const value = line?.slice('SEED_ADMIN_PASSWORD='.length).trim().replace(/^"|"$/g, '');
  return value && value !== 'change-me' ? value : undefined;
}

/**
 * The admin password is never stored in the repo. It comes from
 * E2E_PASSWORD, or else from SEED_ADMIN_PASSWORD in the local backend/.env.
 */
export function e2ePassword(): string {
  const password = process.env['E2E_PASSWORD'] ?? seedPassword();
  if (!password) {
    throw new Error(
      'Set E2E_PASSWORD to the admin password (or SEED_ADMIN_PASSWORD in backend/.env).',
    );
  }
  return password;
}
