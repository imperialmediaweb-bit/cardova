import nodemailer from 'nodemailer';
import { env } from '../config/env';

// Resend uses a simple HTTP API
let resendClient: {
  send: (opts: { from: string; to: string; subject: string; html: string }) => Promise<void>;
} | null = null;

if (env.RESEND_API_KEY) {
  resendClient = {
    async send(opts: { from: string; to: string; subject: string; html: string }) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
        },
        body: JSON.stringify(opts),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Resend error: ${res.status} ${body}`);
      }
    },
  };
  console.log('Email: Using Resend');
}

const smtpTransporter =
  !resendClient && env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      })
    : null;

if (smtpTransporter) {
  console.log('Email: Using SMTP');
}

/** False when emails can only be written to the log. */
export const emailConfigured = !!(resendClient || smtpTransporter);

if (!emailConfigured) {
  console.warn('Email not configured — emails will be logged to console');
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (resendClient) {
    await resendClient.send({ from: env.EMAIL_FROM, to, subject, html });
  } else if (smtpTransporter) {
    await smtpTransporter.sendMail({ from: env.EMAIL_FROM, to, subject, html });
  } else {
    console.log(`[EMAIL] To: ${to} | Subject: ${subject}`);
  }
}

/** Names are typed by people: they must show as text, never as markup or links. */
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function emailTemplate(title: string, body: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f4f1e8; padding: 40px 20px; margin: 0;">
      <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 12px; border-top: 4px solid #c9a24d; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 40px; height: 40px; background: #141413; border: 3px solid #c9a24d; border-radius: 9px; line-height: 40px; color: #f2efe6; font-weight: 800; font-size: 24px;">C</div>
        </div>
        <h1 style="font-size: 22px; color: #111; margin: 0 0 8px; text-align: center; overflow-wrap: anywhere;">${title}</h1>
        ${body}
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0 16px;">
        <p style="color: #9ca3af; font-size: 12px; margin: 0; text-align: center;">Cardova — Your digital business card</p>
      </div>
    </body>
    </html>
  `;
}

export async function sendVerificationEmail(email: string, token: string): Promise<void> {
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${token}`;
  await sendEmail(
    email,
    'Verify your Cardova email',
    emailTemplate(
      'Welcome to Cardova',
      `
        <p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px; text-align: center;">Click below to verify your email and start creating your digital business card.</p>
        <div style="text-align: center;">
          <a href="${verifyUrl}" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">Verify Email</a>
        </div>
        <p style="color: #9ca3af; font-size: 13px; margin: 24px 0 0; text-align: center;">If you didn't create a Cardova account, you can ignore this email.</p>
      `,
    ),
  );
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}`;
  await sendEmail(
    email,
    'Reset your Cardova password',
    emailTemplate(
      'Reset your password',
      `
        <p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px; text-align: center;">Click below to set a new password. This link expires in 1 hour.</p>
        <div style="text-align: center;">
          <a href="${resetUrl}" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">Reset Password</a>
        </div>
        <p style="color: #9ca3af; font-size: 13px; margin: 24px 0 0; text-align: center;">If you didn't request this, you can ignore this email.</p>
      `,
    ),
  );
}

const WELCOME_STEPS = [
  'Create your personal or business card',
  'Use AI to generate your bio and services',
  'Share your card with a simple link',
  'Track who views your card',
];

export async function sendWelcomeEmail(email: string, name: string): Promise<void> {
  await sendEmail(
    email,
    'Welcome to Cardova!',
    emailTemplate(
      `Welcome, ${escapeHtml(name)}!`,
      `
        <p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 16px; text-align: center;">Your account is verified and ready to go. Here's what you can do:</p>
        <table role="presentation" style="width: 100%; background: #faf7ee; border-radius: 8px; padding: 14px 20px; margin: 0 0 24px;">
          ${WELCOME_STEPS.map(
            (step) => `
          <tr>
            <td style="width: 22px; padding: 6px 0; vertical-align: top; color: #9a7432; font-size: 14px; line-height: 20px; font-weight: bold;">&#10003;</td>
            <td style="padding: 6px 0; color: #374151; font-size: 14px; line-height: 20px;">${step}</td>
          </tr>`,
          ).join('')}
        </table>
        <div style="text-align: center;">
          <a href="${env.CLIENT_URL}/dashboard" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">Go to Dashboard</a>
        </div>
      `,
    ),
  );
}

export async function sendUpgradeEmail(
  email: string,
  name: string,
  planName: string,
): Promise<void> {
  await sendEmail(
    email,
    `Welcome to Cardova ${planName}!`,
    emailTemplate(
      `You're on ${escapeHtml(planName)} now, ${escapeHtml(name)}!`,
      `
        <p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 16px; text-align: center;">Thank you for upgrading! Everything in your plan is ready to use. You can change or cancel it anytime from Billing.</p>
        <div style="text-align: center;">
          <a href="${env.CLIENT_URL}/dashboard" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">Go to Dashboard</a>
        </div>
      `,
    ),
  );
}

export async function sendCompanyInviteEmail(
  email: string,
  invite: { companyName: string; inviterName: string; link: string },
): Promise<void> {
  const company = escapeHtml(invite.companyName);
  await sendEmail(
    email,
    `Join ${invite.companyName.replace(/[\r\n]+/g, ' ')} on Cardova`,
    emailTemplate(
      `Join ${company}`,
      `
        <p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px; text-align: center;">${escapeHtml(invite.inviterName)} invited you to ${company} on Cardova, where you will have your own digital business card.</p>
        <div style="text-align: center;">
          <a href="${invite.link}" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">Join ${company}</a>
        </div>
        <p style="color: #9ca3af; font-size: 13px; margin: 24px 0 0; text-align: center;">This link expires in 14 days. If you don't know this company, you can ignore this email.</p>
      `,
    ),
  );
}

const paragraph = (text: string) =>
  `<p style="color: #6b7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px; text-align: center; overflow-wrap: anywhere;">${text}</p>`;

const button = (label: string, path: string) => `
  <div style="text-align: center;">
    <a href="${env.CLIENT_URL}${path}" style="display: inline-block; background: #141413; color: #f0d68a; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">${label}</a>
  </div>`;

const footnote = (text: string) =>
  `<p style="color: #9ca3af; font-size: 13px; margin: 24px 0 0; text-align: center;">${text}</p>`;

/** Sent to the new address. The account keeps the old one until the link is opened. */
export async function sendEmailChangeEmail(email: string, token: string): Promise<void> {
  await sendEmail(
    email,
    'Confirm your new Cardova email',
    emailTemplate(
      'Confirm your new email',
      paragraph('Click below to use this address for your Cardova account.') +
        button('Confirm Email', `/verify-email?token=${token}`) +
        footnote(
          'This link expires in 24 hours. If you did not ask for this, you can ignore this email.',
        ),
    ),
  );
}

/** Sent to the current address, whose owner can stop the change. */
export async function sendEmailChangeNotice(
  email: string,
  newEmail: string,
  cancelToken: string,
): Promise<void> {
  await sendEmail(
    email,
    'Your Cardova email is about to change',
    emailTemplate(
      'Email change requested',
      paragraph(
        `Someone signed in to your account asked to change its email to ${escapeHtml(newEmail)}. This address keeps working until the new one is confirmed.`,
      ) +
        button('Cancel the Change', `/cancel-email-change?token=${cancelToken}`) +
        footnote(
          "If this was you, there is nothing to do. If it wasn't, change your password too.",
        ),
    ),
  );
}

export async function sendPasswordChangedEmail(email: string, name: string): Promise<void> {
  await sendEmail(
    email,
    'Your Cardova password was changed',
    emailTemplate(
      'Password changed',
      paragraph(
        `Hi ${escapeHtml(name)}, the password of your account was just changed and every device was signed out.`,
      ) +
        button('Reset Password', '/forgot-password') +
        footnote("If this was you, there is nothing to do. If it wasn't, reset your password now."),
    ),
  );
}

export async function sendLoginBlockedEmail(email: string, name: string): Promise<void> {
  await sendEmail(
    email,
    'Sign-in to your Cardova account was paused',
    emailTemplate(
      'Too many wrong passwords',
      paragraph(
        `Hi ${escapeHtml(name)}, someone entered a wrong password for your account several times, so signing in is paused for 15 minutes.`,
      ) +
        button('Reset Password', '/forgot-password') +
        footnote(
          'If this was you, wait or reset your password to sign in at once. If not, your account is safe; a strong password keeps it that way.',
        ),
    ),
  );
}

export async function sendPaymentFailedEmail(
  email: string,
  name: string,
  planName: string,
): Promise<void> {
  await sendEmail(
    email,
    'Your Cardova payment failed',
    emailTemplate(
      'Payment failed',
      paragraph(
        `Hi ${escapeHtml(name)}, we could not charge your card for Cardova ${escapeHtml(planName)}. Update it under Manage payment to keep your plan.`,
      ) +
        button('Go to Billing', '/billing') +
        footnote('Your plan stays active while we try again.'),
    ),
  );
}

export async function sendNewLeadEmail(
  email: string,
  cardName: string,
  lead: { name: string; email: string; phone: string; message: string },
): Promise<void> {
  const rows = [
    ['Name', lead.name],
    ['Email', lead.email],
    ['Phone', lead.phone],
    ['Message', lead.message],
  ].filter(([, value]) => value);
  await sendEmail(
    email,
    `New lead from ${cardName.replace(/[\r\n]+/g, ' ')}`,
    emailTemplate(
      'You have a new lead',
      paragraph(`Someone left their details on the card ${escapeHtml(cardName)}.`) +
        `<table role="presentation" style="width: 100%; background: #faf7ee; border-radius: 8px; padding: 14px 20px; margin: 0 0 24px;">
          ${rows
            .map(
              ([label, value]) => `
          <tr>
            <td style="width: 72px; padding: 6px 0; vertical-align: top; color: #9a7432; font-size: 14px; line-height: 20px;">${label}</td>
            <td style="padding: 6px 0; color: #374151; font-size: 14px; line-height: 20px; overflow-wrap: anywhere; white-space: pre-line;">${escapeHtml(value)}</td>
          </tr>`,
            )
            .join('')}
        </table>` +
        button('See Your Leads', '/leads'),
    ),
  );
}
