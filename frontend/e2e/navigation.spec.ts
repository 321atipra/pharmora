import { expect, test } from '@playwright/test';

/** Every screen in the menu (assets/menu/menu.json). */
const SCREENS = [
  '/medicine',
  '/composition',
  '/category',
  '/pack-size',
  '/doctor',
  '/staff',
  '/audit',
  '/supplier',
  '/purchase',
  '/sales/pos',
  '/sales',
  '/customer',
  '/stock',
  '/batch',
  '/expiry',
];

for (const path of SCREENS) {
  test(`${path} opens without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.url().includes('/api/') && r.status() >= 400) {
        errors.push(`${r.status()} ${r.request().method()} ${r.url()}`);
      }
    });
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path.replace('/', '\\/')));
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });
}
