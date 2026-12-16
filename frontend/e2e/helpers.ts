import { APIRequestContext, expect, Page } from '@playwright/test';
import { API_URL, E2E_USER, e2ePassword } from './env';

/**
 * Collects problems while a page is open: script errors, and API calls that
 * fail with a server error (5xx) or any other error status (4xx).
 * Call `expectNoErrors()` at the end of a test.
 */
export function watchErrors(page: Page): { errors: string[]; expectNoErrors: () => void } {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`script error: ${e.message}`));
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.request().method()} ${r.url()}`);
    }
  });
  return { errors, expectNoErrors: () => expect(errors).toEqual([]) };
}

/** Opens a screen and waits until its data has loaded. */
export async function openScreen(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await expect(page).not.toHaveURL(/\/auth\/login/);
}

let token: string | undefined;

/** A login token for calling the API directly (cached for the run). */
export async function apiToken(request: APIRequestContext): Promise<string> {
  if (!token) {
    const res = await request.post(`${API_URL}/auth/login`, {
      data: { email: E2E_USER, password: e2ePassword() },
    });
    expect(res.ok(), 'admin login').toBeTruthy();
    token = ((await res.json()) as { token: string }).token;
  }
  return token;
}

/** GET an API path as the admin user. */
export async function apiGet<T = unknown>(
  request: APIRequestContext,
  path: string,
): Promise<{ status: number; body: T }> {
  const res = await request.get(`${API_URL}/${path}`, {
    headers: { Authorization: `Bearer ${await apiToken(request)}` },
  });
  const text = await res.text();
  return { status: res.status(), body: (text ? JSON.parse(text) : null) as T };
}

/** Id of the first record a list endpoint returns (undefined if empty). */
export async function firstId(
  request: APIRequestContext,
  path: string,
): Promise<number | undefined> {
  const { body } = await apiGet<{ id: number }[]>(request, path);
  return Array.isArray(body) ? body[0]?.id : undefined;
}

/** POST / DELETE an API path as the admin user (for setting up and cleaning up). */
export async function apiSend<T = unknown>(
  request: APIRequestContext,
  method: 'post' | 'delete',
  path: string,
  data?: unknown,
): Promise<{ status: number; body: T }> {
  const res = await request[method](`${API_URL}/${path}`, {
    headers: { Authorization: `Bearer ${await apiToken(request)}` },
    data,
  });
  const text = await res.text();
  return { status: res.status(), body: (text ? JSON.parse(text) : null) as T };
}

/** Picks an option in a dropdown (PrimeNG select) by the select's id. */
export async function pickOption(page: Page, selectId: string, option: string | RegExp): Promise<void> {
  await page.locator(`p-select#${selectId}`).click();
  await page.getByRole('option', { name: option }).first().click();
}

/** The text of the newest toast message. */
export function toast(page: Page) {
  return page.locator('.p-toast-message').last();
}

/** A unique number for test data, e.g. "482913". */
export const stamp = (): string => Date.now().toString().slice(-6);
