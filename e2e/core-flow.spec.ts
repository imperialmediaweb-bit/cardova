import { expect, test } from '@playwright/test';

const DEMO = { email: 'luminous@demo.cardova.app', password: 'Demo123!' };

test('landing page loads and links to sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Cardova/i);
  await expect(page.getByRole('link', { name: /log ?in|sign ?in/i }).first()).toBeVisible();
});

test('login page lists the three demo accounts and no admin', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('sarah@demo.cardova.app', { exact: false }).or(page.getByText('Personal Card'))).toBeVisible();
  await expect(page.getByText('Bella Cucina')).toBeVisible();
  await expect(page.getByText('Luminous Digital')).toBeVisible();
  await expect(page.getByText('admin@cardova.app')).toHaveCount(0);
});

test('demo user signs in, edits the card and sees it on the public page', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(DEMO.email);
  await page.getByLabel('Password').fill(DEMO.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/dashboard/);

  const titleInput = page.getByLabel('Location', { exact: true });
  await expect(titleInput).toBeVisible();
  const originalLocation = await titleInput.inputValue();
  const newLocation = `E2E City ${Date.now()}`;

  await titleInput.fill(newLocation);
  await page.getByRole('button', { name: 'Save Card' }).click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();

  const publicPage = await page.context().newPage();
  await publicPage.goto('/luminous');
  await expect(publicPage.getByText(newLocation)).toBeVisible();
  await publicPage.close();

  // Put the shared demo card back the way visitors expect it.
  await titleInput.fill(originalLocation);
  await page.getByRole('button', { name: 'Save Card' }).click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();
});

test('private pages redirect anonymous visitors to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
});

test('unknown public card shows a not-found state', async ({ page }) => {
  await page.goto('/no-such-card-e2e');
  await expect(page.getByText(/not found|doesn.t exist/i).first()).toBeVisible();
});
