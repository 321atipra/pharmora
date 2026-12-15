import { expect, test } from '@playwright/test';

// these tests start logged out
test.use({ storageState: { cookies: [], origins: [] } });

test('opening the app without a login goes to the login page', async ({ page }) => {
  await page.goto('/medicine');
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('a wrong password shows an error and stays on login', async ({ page }) => {
  await page.goto('/auth/login');
  await page.locator('#userName').fill('admin@pharmora.in');
  await page.locator('#password').fill('wrong-password-1!');
  await page.locator('form.auth-form button[type=submit]').click();
  await expect(page.locator('.p-toast-message')).toContainText(/invalid/i);
  await expect(page).toHaveURL(/\/auth\/login/);
});
