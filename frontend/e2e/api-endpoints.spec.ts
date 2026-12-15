import { expect, test } from '@playwright/test';
import { apiGet, firstId } from './helpers';

/**
 * Calls every read endpoint of the API as the admin user and fails on any
 * error status. Endpoints with an id use the first record of their list.
 */
const LISTS = [
  'auth/me',
  'audit-logs',
  'categories',
  'compositions',
  'customers',
  'doctors',
  'lookups',
  'lookups/types',
  'medicines',
  'notifications',
  'notifications/unread-count',
  'pack-units',
  'purchase-orders',
  'reports/sales',
  'reports/purchases',
  'reports/stock-valuation',
  'reports/gst',
  'reports/expiry',
  'sales',
  'settings/store',
  'staff',
  'stock-ins',
  'stock/summary',
  'stock/batches',
  'stock/movements',
  'suppliers',
];

/** [list endpoint, detail paths built from the first id] */
const DETAILS: [string, (id: number) => string[]][] = [
  ['customers', (id) => [`customers/${id}`, `customers/${id}/purchases`]],
  ['doctors', (id) => [`doctors/${id}`]],
  ['lookups', (id) => [`lookups/${id}`]],
  ['medicines', (id) => [`medicines/${id}`, `sales/sellable-batches?medicineId=${id}`]],
  ['purchase-orders', (id) => [`purchase-orders/${id}`]],
  ['sales', (id) => [`sales/${id}`]],
  ['staff', (id) => [`staff/${id}`]],
  ['stock-ins', (id) => [`stock-ins/${id}`]],
  ['stock/batches', (id) => [`stock/batches/${id}`]],
  ['suppliers', (id) => [`suppliers/${id}`, `suppliers/${id}/ledger`]],
];

test.describe('API read endpoints', () => {
  for (const path of LISTS) {
    test(`GET ${path}`, async ({ request }) => {
      const { status, body } = await apiGet(request, path);
      expect(status, JSON.stringify(body)).toBe(200);
    });
  }

  for (const [list, paths] of DETAILS) {
    test(`GET ${list}/:id`, async ({ request }) => {
      const id = await firstId(request, list);
      test.skip(id === undefined, `no ${list} records to open`);
      for (const path of paths(id as number)) {
        const { status, body } = await apiGet(request, path);
        expect(status, `${path}: ${JSON.stringify(body)}`).toBe(200);
      }
    });
  }
});
