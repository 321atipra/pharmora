import { expect, test } from '@playwright/test';
import { API_URL, E2E_USER, e2ePassword } from './env';

test.describe('API', () => {
  test('health check needs no login', async ({ request }) => {
    const res = await request.get(`${API_URL}/health`);
    expect(res.ok()).toBeTruthy();
  });

  test('data needs a login token', async ({ request }) => {
    const res = await request.get(`${API_URL}/medicines`);
    expect(res.status()).toBe(401);
  });

  test('wrong password is refused', async ({ request }) => {
    const res = await request.post(`${API_URL}/auth/login`, {
      data: { email: E2E_USER, password: 'not-the-password-1!' },
    });
    expect(res.status()).toBe(401);
  });

  test('login returns a token that opens the API', async ({ request }) => {
    const login = await request.post(`${API_URL}/auth/login`, {
      data: { email: E2E_USER, password: e2ePassword() },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const res = await request.get(`${API_URL}/medicines`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.ok()).toBeTruthy();
  });
});
