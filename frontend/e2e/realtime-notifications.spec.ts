import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const ADMIN_EMAIL = process.env['E2E_ADMIN_EMAIL'] ?? 'admin@garagepro.local';
const ADMIN_PASSWORD = process.env['E2E_ADMIN_PASSWORD'] ?? 'change-this-development-password';

test.describe('Realtime and notifications', () => {
  test('admin gets a socket handshake token, opens the socket, and the bell lists notifications', async ({
    page,
    context,
  }) => {
    const tokenResponses: number[] = [];
    const socketUrls: string[] = [];
    const closedSockets: string[] = [];
    const consoleErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.url().includes('/api/realtime/token')) tokenResponses.push(res.status());
    });
    page.on('websocket', (ws) => {
      if (!ws.url().includes('socket.io')) return;
      socketUrls.push(ws.url());
      ws.on('close', () => closedSockets.push(ws.url()));
    });

    await page.goto('/login');
    await page.fill('input[type="email"]', ADMIN_EMAIL);
    await page.fill('input[type="password"]', ADMIN_PASSWORD);
    await page.click('button[type="submit"]');

    const reachedAdmin = await page
      .waitForURL('**/admin', { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    test.skip(
      !reachedAdmin,
      'Requires the seeded bootstrap admin (set E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD)'
    );

    const bell = page.getByRole('button', { name: /Notifications/i });
    await expect(bell).toBeVisible();

    // Realtime handshake: BFF token -> Socket.IO connection on the backend origin.
    await expect
      .poll(() => tokenResponses.filter((status) => status === 200).length, { timeout: 15000 })
      .toBeGreaterThan(0);
    await expect.poll(() => socketUrls.length, { timeout: 15000 }).toBeGreaterThan(0);

    // Tokens must never reach JS-accessible storage or non-httpOnly cookies.
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      cookies: document.cookie,
    }));
    expect(storage.local).toEqual([]);
    expect(storage.session).toEqual([]);
    expect(storage.cookies).toBe('');

    // Keyboard access: open with Enter, close with Escape, heading is exposed.
    await bell.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Notifications' })).toBeHidden();

    // Skip link targets the main landmark.
    await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);
    await expect(page.locator('#main-content')).toHaveCount(1);

    // Bell popover opens on click and shows either notifications or the empty state.
    await bell.click();
    await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Logout clears cookies and closes the socket.
    await page.getByRole('button', { name: 'Log Out', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
    const cookies = await context.cookies();
    expect(cookies.find((cookie) => cookie.name === 'gp_at')).toBeUndefined();
    expect(cookies.find((cookie) => cookie.name === 'gp_rt')).toBeUndefined();
    await expect.poll(() => closedSockets.length, { timeout: 10000 }).toBeGreaterThan(0);

    expect(consoleErrors).toEqual([]);
  });
});
