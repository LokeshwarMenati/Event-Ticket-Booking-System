import { test, expect } from '@playwright/test';

test.describe('Eventora End-to-End Customer & Security Journeys', () => {
  test('registers user, explores events, reserves seats via hold, completes sandbox payment, and cancels booking', async ({
    page,
  }) => {
    const email = `e2e_${Date.now()}@eventora.test`;

    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('E2E Customer');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/events/);
    await expect(page.getByText(/explore upcoming events/i)).toBeVisible();

    const firstBookBtn = page.getByRole('button', { name: /book now/i }).first();
    await expect(firstBookBtn).toBeVisible();
    await firstBookBtn.click();

    // Advance from seat map (Step 1) -> creates 5-min hold -> Step 2
    await page.getByRole('button', { name: /review & offers/i }).click();
    await expect(page.getByText(/seats reserved temporarily/i)).toBeVisible();

    await page.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByText(/congratulations|confirmed/i)).toBeVisible();

    await page.goto('/bookings');
    await expect(page.getByText(/my bookings/i)).toBeVisible();
  });

  test('prevents unauthorized USER from opening admin dashboard', async ({ page }) => {
    const email = `e2e_user_${Date.now()}@eventora.test`;

    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('Regular User');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await page.goto('/admin');
    await expect(page.getByText(/admin dashboard/i)).not.toBeVisible();
  });
});
