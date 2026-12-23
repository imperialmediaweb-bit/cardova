import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { expectToast, linkFrom, pngFile, signIn, waitForMail } from './support/helpers';

/**
 * One new visitor goes through the product the way a real customer would:
 * sign up, verify the email, build a card, share it, receive a lead, manage
 * the account and finally delete it. Steps run in order and share one browser.
 */
test.describe.configure({ mode: 'serial' });

const stamp = Date.now();
const user = {
  name: 'Quinn Tester',
  email: `quinn.${stamp}@example.com`,
  password: 'Journey123',
  newPassword: 'Journey456',
  resetPassword: 'Journey789',
};
let username = '';
let page: Page;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ acceptDownloads: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  page = await context.newPage();
  page.on('dialog', (dialog) => dialog.accept());
});

test.afterAll(async () => {
  await page.context().close();
});

test('sign up asks the visitor to confirm their email', async () => {
  await page.goto('/');
  await page
    .getByRole('link', { name: /get started|sign up|create/i })
    .first()
    .click();
  await expect(page).toHaveURL(/register/);

  await page.getByLabel('Full Name').fill(user.name);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText(/check your email/i).first()).toBeVisible();
});

test('login is refused until the email is verified', async () => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByText(/verify your email/i).first()).toBeVisible();
  await expect(page).toHaveURL(/login/);
});

test('the verification link from the email activates the account', async () => {
  const mail = await waitForMail(user.email, /verify/i);
  await page.goto(linkFrom(mail, '/verify-email'));
  await expect(page.getByText(/verified/i).first()).toBeVisible();

  const welcome = await waitForMail(user.email, /welcome/i).catch(() => null);
  expect(welcome === null || welcome.subject.length > 0).toBe(true);
});

test('the new user signs in and gets a starter card', async () => {
  await signIn(page, user.email, user.password);
  const usernameInput = page.getByLabel('Username');
  await expect(usernameInput).not.toHaveValue('');
  username = await usernameInput.inputValue();
  expect(username).toMatch(/^[a-z0-9-]{3,}$/);
});

test('profile details are edited and saved', async () => {
  await page.getByLabel('Display Name').fill('Quinn Tester QA');
  await page.getByLabel('Title').fill('Quality Engineer');
  await page.getByLabel('Company').fill('Cardova QA Lab');
  await page.getByLabel('Location').fill('Cluj-Napoca, RO');
  await page
    .getByPlaceholder('Tell people about yourself...')
    .fill('I break things so customers never have to.');

  await page.getByRole('button', { name: /Social Links/ }).click();
  await page.getByPlaceholder('https://example.com').fill('https://quinn.example.com');
  await page.getByPlaceholder('name@example.com').fill(user.email);
  await page.getByPlaceholder('+1 234 567 8900').fill('+40 700 000 000');
  await page
    .getByPlaceholder('https://linkedin.com/in/username')
    .fill('https://linkedin.com/in/quinn');

  await page.getByRole('button', { name: 'Save Card' }).click();
  await expectToast(page, 'Card saved!');

  await page.reload();
  await expect(page.getByLabel('Display Name')).toHaveValue('Quinn Tester QA');
  await expect(page.getByLabel('Location')).toHaveValue('Cluj-Napoca, RO');
});

test('an avatar image is uploaded', async () => {
  await page.locator('input[type="file"]').first().setInputFiles(pngFile('avatar.png'));
  await expectToast(page, 'Avatar uploaded');
});

test('a non-image file is rejected as avatar', async () => {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
  await expectToast(page, 'Only image files are allowed');
});

test('the QR code downloads as a PNG image', async () => {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'QR' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`${username}-qr.png`);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
});

test('the vCard downloads with the saved contact details', async () => {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'vCard' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`${username}.vcf`);
  const vcf = await readFile((await download.path())!, 'utf8');
  expect(vcf).toContain('BEGIN:VCARD');
  expect(vcf).toContain('FN:Quinn Tester QA');
  expect(vcf).toContain('Quality Engineer');
  expect(vcf).toContain('+40 700 000 000');
});

test('the share link is copied to the clipboard', async () => {
  await page.getByTitle('Copy link').click();
  await expectToast(page, 'Link copied!');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(`https://cardova.net/${username}`);
});

test('free plan: premium themes and extra cards stay locked', async () => {
  await page.getByRole('button', { name: /^Theme/ }).click();
  await page.getByRole('button', { name: /Neon/ }).click();
  await expectToast(page, 'Your plan does not include this theme');

  await expect(page.getByTitle('Upgrade your plan to add more cards')).toBeVisible();
});

test('the public card shows the saved profile', async () => {
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto(`/${username}`);
  await expect(visitor.getByRole('heading', { name: 'Quinn Tester QA' })).toBeVisible();
  await expect(visitor.getByText('Quality Engineer')).toBeVisible();
  await expect(visitor.getByText('Cluj-Napoca, RO')).toBeVisible();
  await expect(visitor.getByText('I break things so customers never have to.')).toBeVisible();

  const downloadPromise = visitor.waitForEvent('download');
  await visitor.getByRole('button', { name: 'Save Contact' }).click();
  const vcf = await readFile((await (await downloadPromise).path())!, 'utf8');
  expect(vcf).toContain('FN:Quinn Tester QA');
  await visitor.close();
});

test('switching to a business card unlocks services, links, hours and gallery', async () => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /^Business/ }).click();

  await page.getByRole('button', { name: 'Add Service' }).click();
  await page.getByLabel('Service Name').fill('Exploratory Testing');
  await page
    .getByPlaceholder('Brief description of this service...')
    .fill('Finding the bugs nobody wrote a test for.');
  await page.getByLabel('Price').fill('From $99');

  await page.getByRole('button', { name: 'Add Link' }).click();
  await page.getByLabel('Title', { exact: true }).fill('Book a session');
  await page.getByLabel('URL').fill('https://booking.example.com/quinn');

  await page.getByRole('button', { name: /^Business Hours/ }).click();
  await page.getByRole('button', { name: 'Set Business Hours' }).click();

  await page.getByRole('button', { name: /^Gallery/ }).click();
  await page.locator('input[type="file"]').last().setInputFiles(pngFile('work.png'));
  await expectToast(page, 'Image uploaded');

  await page.getByRole('button', { name: /^Integrations/ }).click();
  const leadSwitch = page.getByRole('switch', { name: 'Lead Capture Form' });
  await leadSwitch.click();
  await expect(leadSwitch).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Save Card' }).click();
  await expectToast(page, 'Card saved!');
});

test('the email signature HTML is copied with a tracked card link', async () => {
  await page.getByRole('button', { name: 'Copy HTML Signature' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Copy HTML Signature' }).click();
  await expectToast(page, 'HTML signature copied!');
  const html = await page.evaluate(() => navigator.clipboard.readText());
  expect(html).toContain(`https://cardova.net/${username}?src=email`);
  expect(html).toContain('Quinn Tester QA');
});

test('a bio template fills the About field', async () => {
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: 'Templates' }).click();
  await dialog.locator('.grid button').first().click();
  for (const input of await dialog.locator('input').all()) {
    await input.fill('QA');
  }
  await dialog.getByRole('button', { name: 'Use This Bio' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByPlaceholder('Tell people about your business...')).not.toHaveValue('');
});

test('AI generation reports a clear error when no AI provider is configured', async () => {
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'AI Generate' }).click();
  await dialog.getByLabel('Job Title').fill('Quality Engineer');
  await dialog.getByLabel('Company').fill('Cardova QA Lab');
  await dialog.getByLabel('Keywords (comma-separated)').fill('testing, automation');
  await dialog.getByRole('button', { name: /^Generate with/ }).click();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /not configured|failed/i })
      .first(),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});

test('a visitor sees the business card, clicks a link and sends a lead', async () => {
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto(`/${username}?src=qr`);
  await expect(visitor.getByText('Exploratory Testing')).toBeVisible();
  await expect(visitor.getByText('From $99')).toBeVisible();
  await expect(visitor.getByRole('link', { name: /Book a session/ })).toHaveAttribute(
    'href',
    'https://booking.example.com/quinn',
  );

  const popupPromise = visitor
    .context()
    .waitForEvent('page')
    .catch(() => null);
  await visitor
    .getByRole('link', { name: /Book a session/ })
    .click({ modifiers: ['ControlOrMeta'] });
  (await popupPromise)?.close();

  await visitor.getByPlaceholder('Your name').fill('Morgan Buyer');
  await visitor.getByPlaceholder(/Your email/).fill('morgan@example.com');
  await visitor.getByPlaceholder(/Message/).fill('Can you test our checkout next week?');
  await visitor.getByRole('button', { name: 'Send Message' }).click();
  await expect(visitor.getByText(/thank|sent/i).first()).toBeVisible();
  await visitor.close();
});

test('the lead arrives in the Leads inbox and can be handled', async () => {
  await page.getByRole('link', { name: 'Leads' }).first().click();
  await expect(page).toHaveURL(/leads/);
  await expect(page.getByText('Morgan Buyer')).toBeVisible();
  await expect(page.getByText('Can you test our checkout next week?')).toBeVisible();

  await page
    .getByTitle(/Mark as read/)
    .first()
    .click();
  await expectToast(page, /marked|read/i).catch(() => undefined);
  await expect(page.getByTitle(/Mark as read/)).toHaveCount(0);
});

test('analytics count the QR visit and the link click', async () => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Analytics' }).click();
  await expect(page.getByRole('heading', { name: 'Traffic Sources' })).toBeVisible();
  await expect(page.getByText(/QR/).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Link Clicks' })).toBeVisible();
  await expect(page.getByText(/Book a session/).first()).toBeVisible();
});

test('the card is listed in the public directory', async () => {
  await page.goto('/directory');
  await page.getByPlaceholder('Search by name, company, or keyword...').fill('Cardova QA Lab');
  await page.getByPlaceholder('Search by name, company, or keyword...').press('Enter');
  await expect(page.getByText('Quinn Tester QA').first()).toBeVisible();
});

test('the account name is changed in Settings', async () => {
  await page.goto('/settings');
  await expect(page.getByLabel('Name')).toHaveValue('Quinn Tester');
  await page.getByLabel('Name').fill('Quinn Renamed');
  await expect(page.getByLabel('Email')).toHaveValue(user.email);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expectToast(page, 'Profile updated');
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('Quinn Renamed');
});

test('the password is changed and the new one works at login', async () => {
  await page.getByLabel('Current Password').fill(user.password);
  await page.getByLabel('New Password', { exact: true }).fill(user.newPassword);
  await page.getByLabel('Confirm New Password').fill(user.newPassword);
  await page.getByRole('button', { name: 'Change Password' }).click();
  await expectToast(page, /Password changed/);
  await expect(page).toHaveURL(/login/, { timeout: 10_000 });
  await signIn(page, user.email, user.newPassword);
});

test('signing out of all devices ends the session', async () => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign Out All Devices' }).click();
  await expect(page).toHaveURL(/login/, { timeout: 10_000 });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
});

test('a forgotten password is reset through the emailed link', async () => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Send Reset Link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  const mail = await waitForMail(user.email, /reset/i);
  await page.goto(linkFrom(mail, '/reset-password'));
  await page.getByLabel('New Password').fill(user.resetPassword);
  await page.getByLabel('Confirm Password').fill(user.resetPassword);
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expectToast(page, 'Password reset successfully');
  await expect(page).toHaveURL(/login/);

  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.newPassword);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/login/);
  await signIn(page, user.email, user.resetPassword);
});

test('billing shows a clear message when payments are not configured', async () => {
  await page.goto('/billing');
  await expect(page.getByRole('heading', { name: 'Billing & Subscription' })).toBeVisible();
  await page.getByRole('button', { name: 'Get Plus' }).click();
  const message = page.getByRole('status').first();
  await expect(message).toBeVisible();
  await expect(page).toHaveURL(/billing/);
  // It goes away by itself even with the mouse resting on it (once it has slid into place).
  await page.waitForTimeout(500);
  const box = (await message.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 5,
  });
  await expect(message).toBeHidden({ timeout: 14_000 });
});

test('an admin finds the user and moves them to Plus', async () => {
  await page.getByRole('button', { name: 'Logout' }).first().click();
  await expect(page).toHaveURL(/login|\/$/);
  await signIn(page, 'admin@cardova.app', 'Admin123!');
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Admin Panel' })).toBeVisible();
  await page.getByPlaceholder('Search by name or email...').fill(user.email);
  await page.getByRole('button', { name: 'Search' }).click();
  const row = page.getByRole('row').filter({ hasText: user.email });
  await expect(row).toHaveCount(1);
  await row.getByTitle('Change plan').selectOption({ label: 'Plus' });
  await expectToast(page, 'User updated');
  await expect(row.getByTitle('Change plan')).toHaveValue('plus');
  await page.getByRole('button', { name: 'Logout' }).first().click();
});

test('an admin creates, edits and deactivates a plan', async () => {
  const planName = `Studio ${Date.now()}`;
  await signIn(page, 'admin@cardova.app', 'Admin123!');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Plans', exact: true }).click();
  await page.getByRole('button', { name: 'New plan' }).click();
  await page.getByLabel('Name', { exact: true }).fill(planName);
  await page.getByLabel('Monthly price ($)').fill('14.50');
  await page.getByLabel('Card limit').fill('5');
  await page.getByLabel('Custom domain').check();
  await page.getByRole('button', { name: 'Create plan' }).click();
  const plan = page.getByRole('region', { name: planName });
  await expect(plan).toContainText('$14.50 / month');
  await expect(plan).toContainText('Up to 5 cards');

  await plan.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Yearly price ($)').fill('145');
  await page.getByLabel('Unlimited cards').check();
  await page.getByRole('button', { name: 'Save plan' }).click();
  await expect(plan).toContainText('$145 / year');
  await expect(plan).toContainText('Unlimited cards');

  await plan.getByRole('button', { name: 'Deactivate' }).click();
  await expect(plan).toContainText('Inactive');
  await page.goto('/billing');
  await expect(page.getByRole('region', { name: 'Turbo plan' })).toBeVisible();
  await expect(page.getByRole('region', { name: `${planName} plan` })).toHaveCount(0);
  await page.getByRole('button', { name: 'Logout' }).first().click();
});

test('on Plus the user creates a second card and uses a premium theme', async () => {
  await signIn(page, user.email, user.resetPassword);
  await page.getByRole('button', { name: 'New Card' }).click();
  await expectToast(page, 'New card created!');

  await page.getByRole('button', { name: /^Theme/ }).click();
  await page.getByRole('button', { name: /Neon/ }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your plan does not include this theme' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expectToast(page, /saved/i);
});

test('legal pages and unknown addresses render properly', async () => {
  await page.goto('/terms');
  await expect(page.getByRole('heading', { name: 'Terms of Service' })).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  await page.goto('/no-such-card-xyz');
  await expect(page.getByRole('heading', { name: 'Card not found' })).toBeVisible();
  await page.goto('/some/deep/missing/page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('key pages fit a phone screen without sideways scrolling', async () => {
  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of ['/', '/dashboard', `/${username}`, '/settings', '/billing', '/directory']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('the account is deleted and can no longer sign in', async () => {
  await page.goto('/settings');
  await page.getByLabel('Enter your password').fill(user.resetPassword);
  await page.getByLabel('Type "DELETE" to confirm').fill('DELETE');
  await page.getByRole('button', { name: 'Delete My Account' }).click();
  await expectToast(page, 'Account deleted');

  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.resetPassword);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto(`/${username}`);
  await expect(page.getByRole('heading', { name: 'Card not found' })).toBeVisible();
});
