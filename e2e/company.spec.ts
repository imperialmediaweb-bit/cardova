import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { linkFrom, pngFile, signIn, waitForMail } from './support/helpers';

const OWNER = 'bella@demo.cardova.app';
const COLLEAGUE = 'luminous@demo.cardova.app';
const DEMO_PASSWORD = 'Demo123!';
const PASSWORD = 'Employee123';

const acceptDialogs = (page: Page) => page.on('dialog', (dialog) => dialog.accept());

async function openTab(page: Page, name: string) {
  await page.goto('/company');
  await page.getByRole('button', { name, exact: true }).click();
}

/** Fills the invitation form and returns the address of the join page. */
async function invite(page: Page, person: { name: string; email: string; card?: RegExp }) {
  await openTab(page, 'Employees');
  await page.getByRole('button', { name: 'Invite employee' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Email').fill(person.email);
  await dialog.getByLabel('Full name').fill(person.name);
  await dialog.getByLabel('Job title').fill('Sales');
  if (person.card) {
    const label = await dialog.getByRole('option', { name: person.card }).textContent();
    await dialog.getByLabel('Card', { exact: true }).selectOption({ label: label!.trim() });
  }
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Invitation ready' })).toBeVisible();
  const link = await page.getByText(/\/join\//).textContent();
  await page.getByRole('button', { name: 'Close' }).click();
  return new URL(link!.trim()).pathname;
}

/** Creates an account from an invitation link, confirms the address and accepts. */
async function joinAsNewPerson(page: Page, path: string, email: string) {
  await page.goto(path);
  await page.getByLabel('Choose a password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account and join' }).click();
  await expect(page.getByText(/Confirm .* then log in/)).toBeVisible();
  await page.goto(linkFrom(await waitForMail(email, /verify/i), '/verify-email'));
  await expect(page.getByText(/verified/i).first()).toBeVisible();
  await signIn(page, email, PASSWORD);
  await page.goto('/company');
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect(page.getByText('On those cards you can:')).toBeVisible();
}

test('a company invites an employee, brands their card and gives it to a replacement', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const stamp = Date.now();
  const company = `E2E Company ${stamp}`;
  const first = { name: 'Anna First', email: `anna-${stamp}@example.com` };
  const second = { name: 'Ben Second', email: `ben-${stamp}@example.com` };
  const [owner, anna, ben, visitor] = await Promise.all(
    Array.from({ length: 4 }, async () => (await browser.newContext()).newPage()),
  );
  [owner, anna, ben].forEach(acceptDialogs);

  await signIn(owner, OWNER, DEMO_PASSWORD);
  await owner.goto('/company');
  await owner.getByLabel('Company name').fill(company);
  await owner.getByRole('button', { name: 'Create company' }).click();
  await expect(owner.getByRole('heading', { name: company, level: 1 })).toBeVisible();

  // Branding applies to every company card.
  await openTab(owner, 'Branding');
  await owner.getByLabel('Company logo').setInputFiles(pngFile('logo.png'));
  await expect(owner.getByAltText(`${company} logo`)).toBeVisible();
  await owner.getByLabel('Company color', { exact: true }).fill('#0055aa');
  await owner.getByLabel('Card theme').selectOption('bold');
  await owner.getByRole('button', { name: 'Save company' }).click();
  await expect(owner.getByText('Company saved')).toBeVisible();

  await joinAsNewPerson(anna, await invite(owner, first), first.email);

  // The employee edits their own card but cannot touch the address or the design.
  await anna.goto('/dashboard');
  await anna.getByRole('button', { name: first.name }).first().click();
  await expect(anna.getByText(`This card belongs to ${company}`)).toBeVisible();
  await expect(anna.getByLabel('Username')).toBeDisabled();
  await expect(anna.getByRole('button', { name: /^Theme/ })).toHaveCount(0);
  const username = await anna.getByLabel('Username').inputValue();
  await anna.getByLabel('Title', { exact: true }).fill('Account Manager');
  await anna.getByRole('button', { name: 'Integrations' }).click();
  await anna.getByRole('switch', { name: 'Lead Capture Form' }).click();
  await anna.getByRole('button', { name: 'Save Card' }).click();
  await expect(anna.getByText('Card saved!')).toBeVisible();

  // The public card carries the company look, and its leads reach the company.
  await visitor.goto(`/${username}`);
  await expect(visitor.getByText(`Account Manager at ${company}`)).toBeVisible();
  await expect(visitor.getByAltText(company)).toBeVisible();
  const send = visitor.getByRole('button', { name: 'Send Message' });
  await expect(send).toHaveCSS('background-color', 'rgb(0, 85, 170)');
  await visitor.getByPlaceholder(/name/i).fill('Client One');
  await visitor.getByPlaceholder(/email/i).fill('client@example.com');
  await send.click();
  await expect(send).toHaveCount(0);

  await openTab(owner, 'Leads');
  await expect(owner.getByText('Client One')).toBeVisible();
  const download = owner.waitForEvent('download');
  await owner.getByRole('button', { name: 'Export CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('client@example.com');
  expect(csv).toContain(first.name);

  // Removing the employee takes the card offline and frees it, slot included.
  await openTab(owner, 'Cards');
  const slots = await owner.getByText(/card slots used/).textContent();
  await openTab(owner, 'Employees');
  await owner.getByRole('button', { name: `Remove ${first.name}` }).click();
  await expect(owner.getByText('Employee removed')).toBeVisible();
  await visitor.goto(`/${username}`);
  await expect(visitor.getByText('Card not found')).toBeVisible();
  await anna.goto('/company');
  await expect(anna.getByRole('heading', { name: company })).toHaveCount(0);

  // The replacement gets the same address and QR code, with fresh details.
  const path = await invite(owner, { ...second, card: new RegExp(`/${username}\\)`) });
  await joinAsNewPerson(ben, path, second.email);
  await visitor.goto(`/${username}`);
  await expect(visitor.getByRole('heading', { name: second.name })).toBeVisible();
  await expect(visitor.getByText('Account Manager')).toHaveCount(0);
  await openTab(owner, 'Cards');
  await expect(owner.getByText(/card slots used/)).toHaveText(slots!);

  await owner.getByRole('button', { name: 'Delete company' }).click();
  await expect(owner.getByRole('button', { name: 'Create company' })).toBeVisible();

  // Leave the demo account with the cards it had.
  await owner.goto('/dashboard');
  await owner.getByTitle(second.name).hover();
  await owner
    .locator('div.group', { has: owner.getByTitle(second.name) })
    .getByTitle('Delete card')
    .click();
  await expect(owner.getByText('Card deleted')).toBeVisible();
});

test('someone with an account joins from the invitation shown in their account', async ({
  browser,
}) => {
  const owner = await (await browser.newContext()).newPage();
  const colleague = await (await browser.newContext()).newPage();
  [owner, colleague].forEach(acceptDialogs);
  const company = `E2E Colleagues ${Date.now()}`;

  await signIn(owner, OWNER, DEMO_PASSWORD);
  await owner.goto('/company');
  await owner.getByLabel('Company name').fill(company);
  await owner.getByRole('button', { name: 'Create company' }).click();
  await expect(owner.getByRole('heading', { name: company, level: 1 })).toBeVisible();
  const path = await invite(owner, {
    name: 'Luminous',
    email: COLLEAGUE,
    card: /No card yet/,
  });

  // The link sends a signed-out person through login and back.
  await colleague.goto(path);
  await colleague.getByRole('link', { name: 'Log in to join' }).click();
  await colleague.getByLabel('Email').fill(COLLEAGUE);
  await colleague.getByLabel('Password').fill(DEMO_PASSWORD);
  await colleague.getByRole('button', { name: 'Log In' }).click();
  await colleague.getByRole('button', { name: `Join ${company}` }).click();
  await expect(colleague).toHaveURL(/dashboard/);

  await openTab(owner, 'Employees');
  await expect(owner.getByText(COLLEAGUE)).toBeVisible();
  await owner.getByRole('button', { name: 'Delete company' }).click();
  await expect(owner.getByRole('button', { name: 'Create company' })).toBeVisible();
});
