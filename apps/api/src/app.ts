import express from 'express';
import cors from 'cors';
import { corsOrigin } from './middleware/corsOrigin';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { env } from './config/env';
import { asyncHandler } from './middleware/asyncHandler';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.router';
import { cardRouter } from './modules/card/card.router';
import { aiRouter } from './modules/ai/ai.router';
import { stripeRouter } from './modules/stripe/stripe.router';
import { analyticsRouter } from './modules/analytics/analytics.router';
import { publicRouter } from './modules/public/public.router';
import { settingsRouter } from './modules/settings/settings.router';
import { adminRouter } from './modules/admin/admin.router';
import { leadsRouter } from './modules/leads/leads.router';
import { planRouter } from './modules/plans/plan.router';
import { companyRouter } from './modules/company/company.router';
import { whiteLabelRouter } from './modules/whitelabel/whitelabel.router';
import { directoryRouter } from './modules/directory/directory.router';
import { pageStatus, robots, sitemap } from './webPages';

const app = express();

// Railway (and most hosts) put one proxy in front of the app; without this every
// visitor shares the proxy's IP and therefore one rate-limit bucket.
app.set('trust proxy', 1);

// Security
app.use(
  helmet({
    contentSecurityPolicy: env.NODE_ENV === 'production' ? false : undefined,
  }),
);
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  }),
);

// Global rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // 500 requests per 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api', globalLimiter);

// Auth rate limiting (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.AUTH_RATE_LIMIT_MAX, // default 20 auth attempts per 15 min
  // Session checks run on every page load and are not password attempts.
  // The integration suite logs in far more often than a real visitor.
  skip: (req) => env.NODE_ENV === 'test' || req.path === '/me' || req.path === '/refresh',
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, please try again later.' },
});

// Logging
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Body parsing — stripe webhook needs raw body, so it handles its own parsing in its router
app.use((req, res, next) => {
  if (req.originalUrl === '/api/stripe/webhook') {
    next();
  } else {
    express.json({ limit: '10mb' })(req, res, next);
  }
});
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(compression());

// Static files (for locally stored avatars/gallery)
if (!env.CLOUDINARY_URL) {
  app.use('/uploads', express.static(path.join(env.STORAGE_PATH)));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authLimiter, authRouter);
app.use('/api/card', cardRouter);
app.use('/api/ai', aiRouter);
app.use('/api/stripe', stripeRouter);
app.use('/api/plans', planRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/public', publicRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/leads', leadsRouter);
app.use('/api/directory', directoryRouter);
app.use('/api/company', companyRouter);
app.use('/api/whitelabel', whiteLabelRouter);

app.get('/sitemap.xml', asyncHandler(sitemap));
app.get('/robots.txt', robots);

// Serve frontend static files in production
if (env.NODE_ENV === 'production') {
  const webDist = path.resolve(__dirname, '../../web/dist');
  // Hashed build files never change: let browsers keep them for a year.
  app.use(
    '/assets',
    express.static(path.join(webDist, 'assets'), { immutable: true, maxAge: '1y' }),
  );
  app.use(express.static(webDist, { maxAge: '1d', index: false }));

  // SPA fallback: any non-API route serves index.html, which shows its own "not found" page.
  app.get('*', async (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    const status = await pageStatus(req.path, req.hostname).catch(() => 200);
    res.status(status).sendFile(path.join(webDist, 'index.html'));
  });
}

// Error handler (must be last)
app.use(errorHandler);

export { app };
