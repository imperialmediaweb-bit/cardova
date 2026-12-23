import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4300);

/**
 * End-to-end checks against the production build: the API serves the web app,
 * exactly as it runs on Railway. Build first with `npm run build`.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node e2e/support/mailbox.mjs',
      url: 'http://localhost:2526/health',
      reuseExistingServer: false,
      timeout: 15_000,
    },
    {
      command: 'node apps/api/dist/index.js',
      url: `http://localhost:${PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'production',
        PORT: String(PORT),
        DATABASE_URL:
          process.env.E2E_DATABASE_URL ??
          'postgresql://cardova:cardova@localhost:5432/cardova_test',
        JWT_ACCESS_SECRET: 'e2e-access-secret-0123456789',
        JWT_REFRESH_SECRET: 'e2e-refresh-secret-0123456789',
        CLIENT_URL: `http://localhost:${PORT}`,
        STORAGE_PATH: '/tmp/cardova-e2e-uploads',
        // The suite logs in far more often than one visitor would.
        AUTH_RATE_LIMIT_MAX: '500',
        // Real emails go to the local catcher in e2e/support/mailbox.mjs.
        SMTP_HOST: 'localhost',
        SMTP_PORT: '2525',
        SMTP_USER: 'mailbox',
        SMTP_PASS: 'mailbox',
        EMAIL_FROM: 'Cardova <noreply@cardova.test>',
      },
    },
  ],
});
