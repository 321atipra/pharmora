/** Shared settings for the e2e tests. */
export const API_URL = process.env['E2E_API_URL'] ?? 'http://localhost:3000/api';
export const E2E_USER = process.env['E2E_USER'] ?? 'admin@pharmora.in';

/** The admin password is never stored in the repo: pass it as E2E_PASSWORD. */
export function e2ePassword(): string {
  const password = process.env['E2E_PASSWORD'];
  if (!password) {
    throw new Error(
      'Set E2E_PASSWORD to the admin password (SEED_ADMIN_PASSWORD in backend/.env).',
    );
  }
  return password;
}
