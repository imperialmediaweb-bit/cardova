import { expect, Page, test } from '@playwright/test';
import { expectToast, linkFrom, signIn, waitForMail } from './support/helpers';

/**
 * Things that go wrong in daily use: a mistyped email address, a link opened twice, a form
 * sent half empty. Each one must be explained on the page and never lock anyone out.
 */

const DEMO_PASSWORD = 'Demo123!';
const PASSWORD = 'Quality123';
const stamp = Date.now();
const email = `casey.${stamp}@example.com`;
const newEmail = `casey.new.${stamp}@example.com`;

test.describe.configure({ mode: 'serial' });

let page: Page;
let dialogs: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    dialog.accept();
  });
});
test.afterAll(() => page.context().close());

test('a confirmation link opened twice says the email is already confirmed', async () => {
  await page.goto('/register');
  await page.getByLabel('Full Name').fill('Casey Careful');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText(/check your email/i).first()).toBeVisible();

  const link = linkFrom(await waitForMail(email, /verify/i), '/verify-email');
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Email Verified' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Email already confirmed' })).toBeVisible();
  await signIn(page, email, PASSWORD);
});

test('a new email address is used only after it is confirmed', async () => {
  await page.goto('/settings');
  await expect(page.getByLabel('Email')).toHaveValue(email);
  await page.getByLabel('Email').fill(newEmail);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Waiting for you to open the link')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(email);

  // The current address is told and can stop it.
  const notice = await waitForMail(email, /about to change/i);
  await page.goto(linkFrom(notice, '/cancel-email-change'));
  await page.getByRole('button', { name: 'Cancel the email change' }).click();
  await expect(page.getByRole('heading', { name: 'Email change cancelled' })).toBeVisible();
  const first = linkFrom(await waitForMail(newEmail, /confirm/i), '/verify-email');
  await page.goto(first);
  await expect(page.getByRole('heading', { name: 'Verification Failed' })).toBeVisible();

  await page.goto('/settings');
  await expect(page.getByText('Waiting for you to open the link')).toHaveCount(0);
  await page.getByLabel('Email').fill(newEmail);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Waiting for you to open the link')).toBeVisible();
  let second = first;
  await expect
    .poll(async () => {
      second = linkFrom(await waitForMail(newEmail, /confirm/i), '/verify-email');
      return second;
    })
    .not.toBe(first);
  await page.goto(second);
  await expect(page.getByText(`Your email is now ${newEmail}`)).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByLabel('Email')).toHaveValue(newEmail);
});

test('social links and opening hours are checked before they reach the card', async () => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /^Business/ }).click();
  await page.getByRole('button', { name: /^Social Links/ }).click();
  await page.getByLabel('Website').fill('javascript:alert(1)');
  await expect(page.getByText('Enter a web address that starts with https://')).toBeVisible();
  await page.getByRole('button', { name: 'Save Card' }).click();
  await expectToast(page, /web address/);
  await page.getByLabel('Website').fill('https://example.com');

  await page.getByRole('button', { name: /^Business Hours/ }).click();
  await page.getByRole('button', { name: 'Set Business Hours' }).click();
  await page.getByRole('switch', { name: 'Open on Sunday' }).click();
  await page.getByRole('button', { name: 'Save Card' }).click();
  await expectToast(page, 'Card saved!');

  const username = await page.getByLabel('Username').inputValue();
  await page.goto(`/${username}`);
  await expect(page.getByText('Sunday').locator('..')).toContainText('09:00 — 18:00');
});

test('an invitation can be declined from its page', async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  owner.on('dialog', (dialog) => dialog.accept());
  await signIn(owner, 'bella@demo.cardova.app', DEMO_PASSWORD);
  await owner.goto('/company');
  await owner.getByRole('button', { name: 'Create company' }).click();
  await expect(owner.getByText('Enter your company name')).toBeVisible();
  await owner.getByLabel('Company name').fill(`Declined ${stamp}`);
  await owner.getByRole('button', { name: 'Create company' }).click();
  await owner.getByRole('button', { name: 'Employees', exact: true }).click();
  await owner.getByRole('button', { name: 'Invite employee' }).click();
  await owner.getByLabel('Email').fill(newEmail);
  await owner.getByLabel('Full name').fill('Casey');
  await owner.getByLabel('Card', { exact: true }).selectOption('');
  await owner.getByRole('button', { name: 'Send invitation' }).click();
  const link = await owner.getByText(/\/join\/[a-f0-9]+/).textContent();
  await owner.getByRole('button', { name: 'Close' }).click();

  await page.goto(new URL(link!.trim()).pathname);
  await page.getByRole('button', { name: 'Decline invitation' }).click();
  await expect(page.getByText('You will not join')).toBeVisible();

  await owner.goto('/company');
  await owner.getByRole('button', { name: 'Delete company' }).click();
  await expect(owner.getByRole('button', { name: 'Create company' })).toBeVisible();
  await owner.context().close();
});

test('the admin panel says when nothing matches and asks before changing roles', async ({
  browser,
}) => {
  const admin = await (await browser.newContext()).newPage();
  let question = '';
  admin.on('dialog', (dialog) => {
    question = dialog.message();
    dialog.dismiss();
  });
  await signIn(admin, 'admin@cardova.app', 'Admin123!');
  await admin.goto('/admin');
  const search = admin.getByPlaceholder('Search by name or email...');
  await search.fill('nobody-at-all');
  await admin.getByRole('button', { name: 'Search' }).click();
  await expect(admin.getByText('No results for "nobody-at-all"')).toBeVisible();

  await search.fill(newEmail);
  await admin.getByRole('button', { name: 'Search' }).click();
  await admin.getByTitle('Make Admin').click();
  expect(question).toContain('an administrator?');
  await expect(admin.getByTitle('Make Admin')).toBeVisible();
  await admin.context().close();
});

test('deleting an account explains what is missing', async () => {
  dialogs = [];
  await page.goto('/settings');
  const remove = page.getByRole('button', { name: 'Delete My Account' });
  await remove.click();
  await expect(page.getByRole('alert')).toHaveText('Enter your password');
  await page.getByLabel('Enter your password').fill(PASSWORD);
  await page.getByLabel('Type "DELETE" to confirm').fill('delete');
  await remove.click();
  await expect(page.getByRole('alert')).toHaveText(/capital letters/);
  expect(dialogs).toEqual([]);
  await page.getByLabel('Type "DELETE" to confirm').fill('DELETE');
  await remove.click();
  await expect(page).not.toHaveURL(/settings/);
});

test('missing pages answer 404 and the sitemap is real', async ({ request }) => {
  expect((await request.get('/no-such-card-xyz')).status()).toBe(404);
  expect((await request.get('/luminous')).status()).toBe(200);
  expect((await request.get('/billing')).status()).toBe(200);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.headers()['content-type']).toContain('xml');
  expect(await sitemap.text()).toContain('<urlset');
});

test('pages arrive complete, each with its own title, picture and structured data', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/luminous')).text();
  expect(html).toContain('<title data-rh="true">Alex Rivera');
  expect(html).toContain('rel="canonical" href="https://cardova.net/luminous"');
  expect(html).toContain('property="og:image"');
  const business = JSON.parse(/ld\+json">(.*?)<\/script>/s.exec(html)![1]);
  expect(business).toMatchObject({ '@type': 'LocalBusiness', name: 'Luminous Digital' });
  expect(business.openingHoursSpecification.length).toBeGreaterThan(0);
  expect(business.makesOffer.length).toBeGreaterThan(0);
  expect(await (await request.get('/sarahchen')).text()).toContain('"@type":"Person"');
  expect(await (await request.get('/robots.txt')).text()).toContain('Allow: /');

  // The browser takes over the finished page without building it again or breaking a policy.
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  for (const path of ['/', '/luminous', '/directory', '/login']) {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    const headers = response!.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['permissions-policy']).toContain('camera=()');
    await expect(page.locator('head title')).toHaveCount(1);
  }
  expect(problems).toEqual([]);
});

test('the session is in protected cookies and nothing is left for scripts', async ({
  page,
  context,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('sarah@demo.cardova.app');
  await page.getByLabel('Password', { exact: true }).fill('Demo123!');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');

  const session = (await context.cookies()).filter((c) => /^(access|refresh)Token$/.test(c.name));
  const all = await context.cookies([`${new URL(page.url()).origin}/api/auth/me`]);
  expect(
    all
      .filter((c) => c.httpOnly)
      .map((c) => c.name)
      .sort(),
  ).toEqual(['accessToken', 'refreshToken']);
  expect(session.every((c) => c.secure && c.sameSite === 'Lax')).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('cardova-auth'))).toBeNull();

  // When the short session ends, the page renews it by itself.
  await context.clearCookies({ name: 'accessToken' });
  await page.reload();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('button', { name: /new card|upgrade/i }).first()).toBeVisible();
});

test('nothing can be typed or sent before a page has fully started', async ({ browser }) => {
  // Without scripts the page stays in the state it has while they are still on their way.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/login');
  await expect(page.locator('form')).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('form').first()).toBeAttached();
  await expect(page.locator('form:not([inert])')).toHaveCount(0);
  await page.goto('/directory');
  await expect(page.locator('form[inert]')).toHaveCount(1);
  await context.close();
});
