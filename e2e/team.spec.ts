import { expect, Page, test } from '@playwright/test';

const OWNER = { email: 'bella@demo.cardova.app', password: 'Demo123!' };
const MEMBER = { email: 'luminous@demo.cardova.app', password: 'Demo123!' };

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test('an owner on Plus invites a member who accepts, then the team is removed', async ({
  browser,
}) => {
  const ownerPage = await (await browser.newContext()).newPage();
  const memberPage = await (await browser.newContext()).newPage();
  acceptDialogs(ownerPage);
  acceptDialogs(memberPage);

  await signIn(ownerPage, OWNER);
  await ownerPage.goto('/team');
  const teamName = `E2E Team ${Date.now()}`;
  await ownerPage.getByLabel('Team name').fill(teamName);
  await ownerPage.getByRole('button', { name: 'Create team' }).click();
  await expect(ownerPage.getByRole('heading', { name: teamName })).toBeVisible();

  await ownerPage.getByLabel('Email').fill(MEMBER.email);
  await ownerPage.getByRole('button', { name: 'Invite' }).click();
  await expect(ownerPage.getByText('invitation pending')).toBeVisible();

  await signIn(memberPage, MEMBER);
  await memberPage.goto('/team');
  await expect(memberPage.getByText(teamName)).toBeVisible();
  await memberPage.getByRole('button', { name: 'Accept' }).click();
  await expect(memberPage.getByRole('heading', { name: teamName })).toBeVisible();

  await ownerPage.reload();
  await expect(ownerPage.getByText(MEMBER.email)).toBeVisible();

  // Leave the shared demo accounts without a team.
  await ownerPage.getByRole('button', { name: 'Delete team' }).click();
  await expect(ownerPage.getByRole('button', { name: 'Create team' })).toBeVisible();
});

function acceptDialogs(page: Page) {
  page.on('dialog', (dialog) => dialog.accept());
}
