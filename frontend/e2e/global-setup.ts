import { chromium, FullConfig } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { E2E_USER, e2ePassword } from './env';

/** Logs in once through the UI and saves the session for every test. */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const { baseURL, storageState } = config.projects[0].use;
  mkdirSync('e2e/.auth', { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  await page.goto('/auth/login');
  await page.locator('#userName').fill(E2E_USER);
  await page.locator('#password').fill(e2ePassword());
  await page.locator('form.auth-form button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30_000 });
  await page.context().storageState({ path: storageState as string });
  await browser.close();
}
