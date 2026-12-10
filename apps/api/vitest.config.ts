import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgresql://cardova:cardova@localhost:5432/cardova_test',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
      STRIPE_SECRET_KEY: 'sk_test_cardova_suite',
      STRIPE_WEBHOOK_SECRET: 'whsec_cardova_suite',
      STRIPE_MONTHLY_PRICE_ID: 'price_monthly_suite',
      STRIPE_LIFETIME_PRICE_ID: 'price_lifetime_suite',
      CLIENT_URL: 'http://localhost:5173',
      STORAGE_PATH: '/tmp/cardova-test-uploads',
    },
  },
});
