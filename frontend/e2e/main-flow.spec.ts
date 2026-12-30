import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const ADMIN_EMAIL = process.env['E2E_ADMIN_EMAIL'] ?? 'admin@garagepro.local';
const ADMIN_PASSWORD = process.env['E2E_ADMIN_PASSWORD'] ?? 'change-this-development-password';
const PASSWORD = 'Password123!';

function randomPhone(): string {
  return `98${String(Math.floor(10000000 + Math.random() * 89999999))}`;
}

function randomPlate(): string {
  return `BA 13 CHA ${Math.floor(1000 + Math.random() * 8999)}`;
}

async function login(page: Page, email: string, password: string) {
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
}

test.describe('Main flows', () => {
  test.setTimeout(240_000);

  test('customer request -> admin approve/assign -> mechanic completes -> admin issues invoice and records payment', async ({
    browser,
  }) => {
    const stamp = Date.now().toString(36);
    const customerName = `E2E Customer ${stamp}`;
    const customerEmail = `e2e.flow.customer.${stamp}@example.com`;
    const mechanicName = `E2E Mechanic ${stamp}`;
    const mechanicEmail = `e2e.flow.mechanic.${stamp}@example.com`;
    const vehicleName = `E2E Bike ${stamp}`;
    const plateNumber = randomPlate();
    const requestTitle = 'Brake Inspection';

    const adminContext = await browser.newContext();
    const customerContext = await browser.newContext();
    const mechanicContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const customerPage = await customerContext.newPage();
    const mechanicPage = await mechanicContext.newPage();

    try {
      // 1. Admin session (skip the whole flow when the seeded backend admin is unavailable).
      await adminPage.goto('/login');
      await login(adminPage, ADMIN_EMAIL, ADMIN_PASSWORD);
      const adminReached = await adminPage
        .waitForURL('**/admin', { timeout: 20000 })
        .then(() => true)
        .catch(() => false);
      test.skip(
        !adminReached,
        'Requires the seeded backend admin (set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD)'
      );
      await expect(adminPage.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

      // 2. Customer signs up, logs in, adds a vehicle and requests a service.
      await customerPage.goto('/signup');
      await customerPage.fill('#fullName', customerName);
      await customerPage.fill('#email', customerEmail);
      await customerPage.fill('#phone', randomPhone());
      await customerPage.fill('#password', PASSWORD);
      await customerPage.fill('#confirmPassword', PASSWORD);
      await customerPage.getByRole('button', { name: 'Signup', exact: true }).click();
      await expect(customerPage).toHaveURL(/\/login$/, { timeout: 15000 });

      await login(customerPage, customerEmail, PASSWORD);
      await expect(customerPage).toHaveURL(/\/customer$/, { timeout: 15000 });

      await customerPage.goto('/customer/vehicles');
      await customerPage.getByRole('button', { name: 'Add Vehicle' }).first().click();
      await expect(customerPage.getByRole('dialog')).toBeVisible();
      await customerPage.fill('#vehicle-name', vehicleName);
      await customerPage.locator('#vehicle-type').click();
      await customerPage.getByRole('option', { name: 'Motorbike', exact: true }).click();
      await customerPage.fill('#vehicle-plate', plateNumber);
      await customerPage.fill('#vehicle-brand', 'Bajaj');
      await customerPage.fill('#vehicle-model', 'Pulsar 220');
      await customerPage.getByRole('button', { name: 'Save Vehicle', exact: true }).click();
      await expect(customerPage.getByRole('dialog')).toBeHidden({ timeout: 15000 });
      await expect(customerPage.getByText(vehicleName).first()).toBeVisible({ timeout: 15000 });

      await customerPage.goto('/customer/request-service');
      await expect(
        customerPage.getByRole('button', { name: 'Request', exact: true }).first()
      ).toBeVisible({ timeout: 20000 });
      await customerPage.getByRole('button', { name: 'Request', exact: true }).first().click();
      await expect(customerPage.getByRole('dialog')).toBeVisible();

      await customerPage.locator('#request-vehicle').click();
      await customerPage.getByRole('option', { name: new RegExp(vehicleName) }).click();
      await customerPage.locator('#request-category').click();
      await customerPage.getByRole('option', { name: requestTitle, exact: true }).click();
      await customerPage.fill('#request-description', 'Automated end-to-end verification request.');
      await customerPage.getByRole('button', { name: 'Submit Request', exact: true }).click();
      await expect(customerPage.getByRole('dialog')).toBeHidden({ timeout: 15000 });

      // 3. Mechanic signs up as pending; the admin approves them from the approvals modal.
      await mechanicPage.goto('/signup');
      await mechanicPage.getByRole('radio', { name: 'Mechanic' }).click();
      await mechanicPage.fill('#fullName', mechanicName);
      await mechanicPage.fill('#email', mechanicEmail);
      await mechanicPage.fill('#phone', randomPhone());
      await mechanicPage.fill('#password', PASSWORD);
      await mechanicPage.fill('#confirmPassword', PASSWORD);
      await mechanicPage.getByRole('button', { name: 'Signup', exact: true }).click();
      await expect(
        mechanicPage.getByRole('heading', { name: 'Application Submitted' })
      ).toBeVisible({ timeout: 15000 });

      await adminPage.goto('/admin');
      await adminPage.getByRole('button', { name: /View All Requests/ }).click();
      await expect(
        adminPage.getByRole('heading', { name: 'Account Approval Requests' })
      ).toBeVisible();
      await adminPage
        .getByPlaceholder('Search by applicant name, phone, or email...')
        .fill(mechanicName);
      const applicantCard = adminPage.locator('article', { hasText: mechanicName });
      await expect(applicantCard).toBeVisible({ timeout: 15000 });
      await applicantCard.getByRole('button', { name: 'Approve', exact: true }).click();
      await expect(adminPage.getByText('Mechanic approved').first()).toBeVisible({
        timeout: 15000,
      });
      await adminPage.getByRole('button', { name: 'Close', exact: true }).first().click();
      await expect(adminPage.getByRole('dialog')).toBeHidden({ timeout: 15000 });

      // 4. Admin approves and assigns the request to the newly approved mechanic.
      await adminPage.goto('/admin/service-requests');
      const requestRow = adminPage.locator('tr', { hasText: customerName });
      await expect(requestRow).toBeVisible({ timeout: 15000 });
      await requestRow.getByRole('button', { name: 'Approve', exact: true }).click();
      await expect(adminPage.getByText('Request approved').first()).toBeVisible({
        timeout: 15000,
      });
      const assignTrigger = requestRow.getByRole('combobox', {
        name: /^Assign mechanic to SRQ-/,
      });
      await expect(assignTrigger).toBeEnabled({ timeout: 15000 });
      await assignTrigger.click();
      await adminPage.getByRole('option', { name: mechanicName, exact: true }).click();
      await expect(adminPage.getByText('Mechanic assigned').first()).toBeVisible({
        timeout: 15000,
      });

      // 5. Mechanic logs in, starts the task, and marks it complete.
      await mechanicPage.goto('/login');
      await login(mechanicPage, mechanicEmail, PASSWORD);
      await expect(mechanicPage).toHaveURL(/\/mechanic$/, { timeout: 15000 });
      const taskRow = mechanicPage.locator('tr', { hasText: vehicleName });
      await expect(taskRow).toBeVisible({ timeout: 15000 });
      const taskStatusButton = taskRow.getByRole('button', { name: /Change status for SRQ-/ });
      const requestCode = ((await taskStatusButton.getAttribute('aria-label')) ?? '').match(
        /SRQ-\d+/
      )?.[0];
      expect(requestCode, 'request code shown on the mechanic task action').toBeTruthy();
      await taskStatusButton.click();
      await mechanicPage.getByRole('menuitem', { name: 'Start Task' }).click();
      await expect(taskStatusButton).toContainText('In Progress', { timeout: 15000 });
      await taskStatusButton.click();
      await mechanicPage.getByRole('menuitem', { name: 'Mark as Completed' }).click();
      await expect(mechanicPage.getByRole('dialog')).toBeVisible();
      const completeResponsePromise = mechanicPage.waitForResponse(
        (response) =>
          response.url().includes('/service-requests/') && response.request().method() === 'PATCH'
      );
      await mechanicPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Mark as Completed', exact: true })
        .click();
      const completeResponse = await completeResponsePromise;
      expect(completeResponse.ok(), await completeResponse.text()).toBe(true);
      await expect(taskRow).toContainText('Completed', { timeout: 20000 });

      // 6. Admin finds the drafted invoice, requests payment, then records a manual payment.
      await adminPage.goto('/admin/payments');
      await adminPage
        .getByPlaceholder('Search invoice, job or customer code...')
        .fill(requestCode as string);
      const paymentRow = adminPage.locator('tr', { hasText: requestCode as string });
      await expect(paymentRow).toBeVisible({ timeout: 20000 });

      await paymentRow.getByRole('button', { name: 'Req. Payment', exact: true }).click();
      await expect(adminPage.getByRole('heading', { name: 'Request Payment' })).toBeVisible();
      await adminPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Req. Payment', exact: true })
        .click();
      await expect(adminPage.getByRole('heading', { name: 'Request Payment' })).toBeHidden({
        timeout: 15000,
      });
      await expect(paymentRow.getByText('Unpaid', { exact: true })).toBeVisible({
        timeout: 15000,
      });

      await paymentRow.getByRole('button', { name: 'Record Payment', exact: true }).click();
      await expect(adminPage.getByRole('heading', { name: 'Record Payment' })).toBeVisible();
      await expect(adminPage.locator('#payment-amount')).not.toHaveValue('');
      const recordResponsePromise = adminPage.waitForResponse(
        (response) =>
          response.url().includes('/record-payment') && response.request().method() === 'POST'
      );
      await adminPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Record Payment', exact: true })
        .click();
      const recordResponse = await recordResponsePromise;
      expect(recordResponse.ok(), await recordResponse.text()).toBe(true);
      await expect(adminPage.getByText('Payment recorded').first()).toBeVisible({
        timeout: 15000,
      });
      await expect(adminPage.getByRole('heading', { name: 'Record Payment' })).toBeHidden({
        timeout: 15000,
      });
      await expect(paymentRow.getByText('Paid', { exact: true })).toBeVisible({ timeout: 20000 });
    } finally {
      await adminContext.close();
      await customerContext.close();
      await mechanicContext.close();
    }
  });
});
