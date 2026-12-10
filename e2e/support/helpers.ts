import { expect, Page } from '@playwright/test';

const MAILBOX = 'http://localhost:2526';

export interface Mail {
  to: string[];
  subject: string;
  body: string;
}

/** Waits for an email to arrive at the local catcher and returns the newest one. */
export async function waitForMail(to: string, subject: RegExp): Promise<Mail> {
  let found: Mail | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILBOX}/messages?to=${encodeURIComponent(to)}`);
        const mails = (await res.json()) as Mail[];
        found = mails.filter((m) => subject.test(m.subject)).at(-1);
        return !!found;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return found!;
}

/** Pulls the first link to `path` out of an email body, rebased onto the test server. */
export function linkFrom(mail: Mail, path: string): string {
  const match = new RegExp(`https?://[^"'\\s<>]*${path}\\?token=[A-Za-z0-9]+`).exec(mail.body);
  if (!match) throw new Error(`No ${path} link in email "${mail.subject}"`);
  const url = new URL(match[0]);
  return `${url.pathname}${url.search}`;
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/dashboard/);
}

export async function expectToast(page: Page, text: RegExp | string) {
  await expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();
}

/** A small valid PNG for upload tests. */
export function pngFile(name = 'photo.png') {
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}
