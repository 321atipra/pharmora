import { test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { firstId, openScreen, watchErrors } from './helpers';

/**
 * Opens every screen of the app and fails on a script error or a failed API
 * call (4xx/5xx). Menu screens are read from assets/menu/menu.json, so a new
 * menu item is tested automatically.
 */
interface MenuGroup {
  subMenuResponse?: { routerLink?: string }[];
}
const menu = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'assets', 'menu', 'menu.json'), 'utf8'),
) as MenuGroup[];
const MENU_SCREENS = menu
  .flatMap((g) => g.subMenuResponse ?? [])
  .map((s) => s.routerLink)
  .filter((link): link is string => !!link);

/** Screens that are not in the menu (add/create forms, reports, settings …). */
const OTHER_SCREENS = [
  '/notifications',
  '/report',
  '/report/generate',
  '/report/generate/1',
  '/settings',
  '/settings/edit/1',
  '/auth/change-password',
  '/medicine/create',
  '/category/create',
  '/customer/create',
  '/doctor/create',
  '/staff/create',
  '/supplier/create',
  '/supplier/ledger',
  '/purchase/create',
  '/purchase/grn',
  '/purchase/invoice',
];

/** Edit / view screens, opened with the first record from the API. */
const RECORD_SCREENS: [string, string][] = [
  ['medicines', '/medicine/edit/:id'],
  ['categories', '/category/edit/:id'],
  ['customers', '/customer/edit/:id'],
  ['doctors', '/doctor/edit/:id'],
  ['staff', '/staff/edit/:id'],
  ['suppliers', '/supplier/edit/:id'],
  ['suppliers', '/supplier/ledger/:id'],
  ['purchase-orders', '/purchase/edit/:id'],
  ['purchase-orders', '/purchase/grn/:id'],
  ['sales', '/sales/view/:id'],
];

test.describe('Menu screens', () => {
  for (const path of MENU_SCREENS) {
    test(`${path} opens`, async ({ page }) => {
      const watch = watchErrors(page);
      await openScreen(page, path);
      watch.expectNoErrors();
    });
  }
});

test.describe('Other screens', () => {
  for (const path of OTHER_SCREENS) {
    test(`${path} opens`, async ({ page }) => {
      const watch = watchErrors(page);
      await openScreen(page, path);
      watch.expectNoErrors();
    });
  }
});

test.describe('Edit and view screens', () => {
  for (const [list, route] of RECORD_SCREENS) {
    test(`${route} opens`, async ({ page, request }) => {
      const id = await firstId(request, list);
      test.skip(id === undefined, `no ${list} records to open`);
      const watch = watchErrors(page);
      await openScreen(page, route.replace(':id', String(id)));
      watch.expectNoErrors();
    });
  }
});
