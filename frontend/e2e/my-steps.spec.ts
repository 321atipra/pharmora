import { expect, test } from '@playwright/test';
import { openScreen, watchErrors } from './helpers';

/**
 * Your own test steps go here. Every test is already logged in as admin.
 *
 * Pattern:
 *   1. const watch = watchErrors(page);   // records script errors + failed API calls
 *   2. await openScreen(page, '/route');  // opens a screen and waits for its data
 *   3. click / fill / check things        // see the example below
 *   4. watch.expectNoErrors();            // fails if anything went wrong
 *
 * Handy:
 *   - `npm run e2e:ui` opens Playwright's window, where you can run one test
 *     and watch each step.
 *   - `npx playwright codegen http://localhost:4200` records your clicks as
 *     code you can paste into a test here.
 *   - Run only this file: `npm run e2e -- my-steps`
 */

test.describe('My steps', () => {
  test('example: Master Data shows its values', async ({ page }) => {
    const watch = watchErrors(page);
    await openScreen(page, '/master-data');

    // the table is paged; the first page starts with the Base Unit values
    await expect(page.getByRole('row', { name: /Base Unit\s+Tablets/ })).toBeVisible();
    await expect(page.getByRole('row')).not.toHaveCount(0);

    watch.expectNoErrors();
  });

  // test('my next step', async ({ page }) => {
  //   const watch = watchErrors(page);
  //   await openScreen(page, '/customer/create');
  //   await page.locator('[formcontrolname="name"] input, input[formcontrolname="name"]').fill('Test Customer');
  //   ...
  //   watch.expectNoErrors();
  // });
});
