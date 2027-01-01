import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const PASSWORD = 'Password123!';

/** Unique per run so repeated local/CI runs never collide on email or phone. */
function uniqueIdentity(prefix: string) {
  const stamp = Date.now().toString(36);
  const phone = `98${String(Math.floor(10000000 + Math.random() * 89999999))}`;
  return {
    stamp,
    email: `${prefix}.${stamp}@example.com`,
    phone,
  };
}

async function fillSignup(
  page: Page,
  values: {
    fullName: string;
    email: string;
    phone: string;
  }
) {
  await page.fill('#fullName', values.fullName);
  await page.fill('#email', values.email);
  await page.fill('#phone', values.phone);
  await page.fill('#password', PASSWORD);
  await page.fill('#confirmPassword', PASSWORD);
}

async function login(page: Page, email: string, password: string) {
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
}

test.describe('Authentication flows', () => {
  test('customer signup -> login -> portal redirect -> wrong portal -> logout', async ({
    page,
    context,
  }) => {
    const identity = uniqueIdentity('e2e.customer');

    await page.goto('/signup');
    await expect(page.getByRole('radio', { name: 'Customer' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await fillSignup(page, {
      fullName: `E2E Customer ${identity.stamp}`,
      email: identity.email,
      phone: identity.phone,
    });
    const signupResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/auth/signup') && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Signup', exact: true }).click();
    const response = await signupResponse;
    expect(response.ok()).toBe(true);

    // Customer sign-ups activate immediately and land on the login screen.
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });

    await login(page, identity.email, PASSWORD);
    await expect(page).toHaveURL(/\/customer$/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

    // Session cookies stay httpOnly and are not readable from JS.
    const cookies = await context.cookies();
    const accessCookie = cookies.find((cookie) => cookie.name === 'gp_at');
    const refreshCookie = cookies.find((cookie) => cookie.name === 'gp_rt');
    expect(accessCookie?.httpOnly).toBe(true);
    expect(refreshCookie?.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).toBe('');

    // A customer opening the admin portal is sent back to their own portal.
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/customer$/, { timeout: 15000 });

    // Logout clears the session and returns to login.
    await page.getByRole('button', { name: 'Logout', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
    const afterLogout = await context.cookies();
    expect(afterLogout.find((cookie) => cookie.name === 'gp_at')).toBeUndefined();
    expect(afterLogout.find((cookie) => cookie.name === 'gp_rt')).toBeUndefined();
  });

  test('mechanic signup shows pending approval state and cannot log in yet', async ({ page }) => {
    const identity = uniqueIdentity('e2e.mechanic');
    const fullName = `E2E Mechanic ${identity.stamp}`;

    await page.goto('/signup');
    await page.getByRole('radio', { name: 'Mechanic' }).click();
    await expect(page.getByRole('radio', { name: 'Mechanic' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await fillSignup(page, { fullName, email: identity.email, phone: identity.phone });
    await page.getByRole('button', { name: 'Signup', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Application Submitted' })).toBeVisible({
      timeout: 15000,
    });

    // Pending mechanics must wait for admin approval before they can sign in.
    await page.goto('/login');
    await login(page, identity.email, PASSWORD);
    await expect(
      page.getByText('Your account is pending approval. Please wait for an admin to approve it.')
    ).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/login$/);
  });

  test('public paths accessible without auth', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();

    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: 'Create Your Account' })).toBeVisible();

    await page.goto('/forgot-password');
    await expect(page.locator('h1, h2').first()).toBeVisible();

    await page.goto('/complete-profile');
    await expect(page.getByRole('heading', { name: 'Complete Your Profile' })).toBeVisible();
  });
});
