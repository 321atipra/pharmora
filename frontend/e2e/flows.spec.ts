import { expect, test } from '@playwright/test';
import { apiGet, apiSend, openScreen, pickOption, stamp, toast, watchErrors } from './helpers';

/**
 * Click flows: real tasks done through the screens, the way a user does
 * them. Each test cleans up what it creates.
 */

interface Batch {
  batchId: number;
  availableQty: number;
  unitsPerPack: number;
}
interface Medicine {
  id: number;
  brandName: string;
}

/** Loose units left of a medicine (all sellable batches). */
async function unitsInStock(
  request: Parameters<typeof apiGet>[0],
  brandName: string,
): Promise<number> {
  const meds = (await apiGet<Medicine[]>(request, 'medicines')).body;
  const med = meds.find((m) => m.brandName === brandName);
  expect(med, `${brandName} exists`).toBeTruthy();
  const batches = (await apiGet<Batch[]>(request, `sales/sellable-batches?medicineId=${med!.id}`)).body;
  return batches.reduce((s, b) => s + b.availableQty, 0);
}

/** Removes a test customer by phone, if it was saved. */
async function deleteCustomer(request: Parameters<typeof apiGet>[0], phone: string): Promise<void> {
  const list = (await apiGet<{ id: number; phone: string }[]>(request, 'customers')).body;
  const found = list.find((c) => c.phone === phone);
  if (found) await apiSend(request, 'delete', `customers/${found.id}`);
}

test.describe('Customer', () => {
  test('add a customer, find it in the list, then delete it', async ({ page, request }) => {
    const watch = watchErrors(page);
    const phone = `98${stamp()}11`;
    const name = `E2E Customer ${phone.slice(-6)}`;

    await openScreen(page, '/customer/create');
    await page.locator('#name').fill(name);
    await page.locator('#phone').fill(phone);
    await pickOption(page, 'customerType', 'Registered');
    await page.getByRole('button', { name: 'Save' }).click();

    try {
      await expect(page).toHaveURL(/\/customer$/);
      watch.expectNoErrors();
      const list = (await apiGet<{ phone: string; name: string }[]>(request, 'customers')).body;
      expect(list.find((c) => c.phone === phone)?.name).toBe(name);
    } finally {
      await deleteCustomer(request, phone);
    }
  });
});

test.describe('Master Data', () => {
  test('add a payment mode, then delete it', async ({ page, request }) => {
    const watch = watchErrors(page);
    const value = `E2E Wallet ${stamp()}`;

    await openScreen(page, '/master-data');
    await page.getByRole('button', { name: 'Add New' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: 'Select Type' }).click();
    await page.getByRole('option', { name: 'Payment Mode', exact: true }).click();
    await dialog.getByRole('textbox', { name: /Value/ }).fill(value);
    await dialog.getByRole('button', { name: /Save/ }).click();

    await expect(dialog).toBeHidden();
    watch.expectNoErrors();

    const rows = (await apiGet<{ id: number; type: string; value: string }[]>(request, 'lookups?type=PAYMENT_MODE')).body;
    const created = rows.find((r) => r.value === value);
    expect(created, 'saved in the master table').toBeTruthy();
    expect((await apiSend(request, 'delete', `lookups/${created!.id}`)).status).toBe(204);
  });
});

test.describe('Billing', () => {
  test('sell 2 strips + 5 tablets for cash, see the invoice, stock goes down', async ({ page, request }) => {
    const watch = watchErrors(page);
    // the print dialog can't be handled in a test: make print() do nothing
    await page.addInitScript(() => {
      window.print = () => undefined;
    });
    const before = await unitsInStock(request, 'Calpol');
    test.skip(before < 35, 'not enough Calpol in stock');

    await openScreen(page, '/sales/pos');
    await page.locator('#customerName').fill('E2E Walk-in');
    await page.getByRole('button', { name: 'Calpol', exact: true }).click();

    // Calpol is a strip of 15 tablets at ₹15.50 a strip, GST included
    await page.locator('#pack-1').fill('2');
    await page.locator('#loose-1').fill('5');
    await page.locator('#loose-1').blur();
    await expect(page.getByText('= 35 Tablets')).toBeVisible();

    await page.getByRole('button', { name: 'Cash' }).click();
    await page.getByRole('button', { name: 'Exact' }).click();
    await page.getByRole('button', { name: /Save/ }).click();
    await page.getByRole('button', { name: /Yes, Print/ }).click();

    // the bill opens with its printable invoice
    await expect(page).toHaveURL(/\/sales\/view\/\d+/);
    const invoice = page.locator('app-invoice-print');
    await expect(invoice).toContainText('TAX INVOICE');
    await expect(invoice).toContainText('Calpol');
    await expect(invoice).toContainText('Rupees');
    watch.expectNoErrors();

    expect(await unitsInStock(request, 'Calpol')).toBe(before - 35);

    // clean up: cancel the bill, which puts the tablets back
    const id = page.url().match(/\/sales\/view\/(\d+)/)![1];
    const cancel = await apiSend(request, 'post', `sales/${id}/cancel`, { reason: 'E2E test bill' });
    expect(cancel.status).toBe(201);
    expect(await unitsInStock(request, 'Calpol')).toBe(before);
  });
});

test.describe('Things the app must refuse', () => {
  test('a prescription medicine cannot be billed without a doctor', async ({ page, request }) => {
    const salesBefore = (await apiGet<unknown[]>(request, 'sales')).body.length;
    await openScreen(page, '/sales/pos');
    await page.locator('#customerName').fill('E2E Walk-in');
    await page.getByRole('button', { name: 'Ciplox', exact: true }).click(); // Schedule H
    await page.getByRole('button', { name: 'Cash' }).click();
    await page.getByRole('button', { name: 'Exact' }).click();
    await page.getByRole('button', { name: /Save/ }).click();

    await expect(toast(page)).toContainText(/prescription/i);
    await expect(page).toHaveURL(/\/sales\/pos/);
    expect((await apiGet<unknown[]>(request, 'sales')).body.length).toBe(salesBefore);
  });

  test('cannot sell more than is in stock', async ({ page, request }) => {
    const units = await unitsInStock(request, 'Calpol');
    await openScreen(page, '/sales/pos');
    await page.getByRole('button', { name: 'Calpol', exact: true }).click();
    await page.locator('#pack-1').fill('99999');
    await page.locator('#pack-1').blur();

    await expect(toast(page)).toContainText(/stock/i);
    // the quantity is cut back to what the batch holds
    const strips = Number(await page.locator('#pack-1').inputValue());
    expect(strips * 15).toBeLessThanOrEqual(units);
  });

  test('a customer phone number cannot be used twice', async ({ page, request }) => {
    const existing = (await apiGet<{ phone: string }[]>(request, 'customers')).body[0];
    test.skip(!existing, 'no customers to clash with');

    await openScreen(page, '/customer/create');
    await page.locator('#name').fill('E2E Duplicate');
    await page.locator('#phone').fill(existing.phone);
    await pickOption(page, 'customerType', 'Registered');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(toast(page)).toBeVisible();
    await expect(page).toHaveURL(/\/customer\/create/);
    const sameName = (await apiGet<{ name: string }[]>(request, 'customers')).body.filter(
      (c) => c.name === 'E2E Duplicate',
    );
    expect(sameName).toHaveLength(0);
  });

  test('a customer cannot be saved without the required fields', async ({ page }) => {
    let posted = false;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/api/customers')) posted = true;
    });
    await openScreen(page, '/customer/create');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL(/\/customer\/create/);
    expect(posted).toBe(false);
  });

  test('a built-in master value cannot be added twice', async ({ page }) => {
    await openScreen(page, '/master-data');
    await page.getByRole('button', { name: 'Add New' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: 'Select Type' }).click();
    await page.getByRole('option', { name: 'Billing Payment Mode', exact: true }).click();
    await dialog.getByRole('textbox', { name: /Value/ }).fill('cash');
    await dialog.getByRole('button', { name: /Save/ }).click();

    // refused, by the form or by the server; the dialog stays open
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/already exists/i).or(toast(page))).toBeVisible();
  });
});
