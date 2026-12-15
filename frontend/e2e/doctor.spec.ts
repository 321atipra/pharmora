import { expect, test } from '@playwright/test';

test('add a doctor, find it in the list, delete it', async ({ page }) => {
  const stamp = Date.now().toString().slice(-6);
  const name = `Dr. E2E Test ${stamp}`;
  const regNo = `E2E-${stamp}`;

  await page.goto('/doctor/create');
  await page.locator('#name').fill(name);
  await page.locator('#registrationNo').fill(regNo);
  await page.locator('#phone').fill('9876501234');
  await page.locator('button[type=submit]').click();

  await expect(page).toHaveURL(/\/doctor$/);
  const row = page.locator('tr', { hasText: regNo });
  await expect(row).toBeVisible();

  // clean up: delete through the list (last action button), then confirm
  await row.locator('button').last().click();
  await page.locator('.confirm-actions button', { hasText: /delete/i }).click();
  await expect(page.locator('tr', { hasText: regNo })).toHaveCount(0);
});
