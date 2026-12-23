// Starts the throwaway test site: the app, a simulated Stripe and a test inbox. Never used in production.
const { spawn } = require('child_process');
const { join } = require('path');
const root = join(__dirname, '..');
const port = process.env.PORT || '4510';
const url = process.env.TEST_SITE_URL || `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
const env = {
  ...process.env,
  PORT: '4500',
  FRONT_PORT: port,
  PUB: url,
  CLIENT_URL: url,
  NODE_ENV: 'production',
  RESEND_API_KEY: 're_test',
  STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_WEBHOOK_SECRET: 'whsec_local',
};
const run = (...args) => {
  const child = spawn('node', args, { cwd: root, env, stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code || 1));
};
run(join(__dirname, 'stripe.cjs'));
run(join(__dirname, 'front.cjs'));
run('-r', join(__dirname, 'preload.cjs'), 'apps/api/dist/index.js');
