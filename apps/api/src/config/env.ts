import { z } from 'zod';

const envSchema = z.object({
  // Required
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),

  // Optional - app works without these but features will be limited
  REDIS_URL: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  // The owner's admin account, created at startup.
  ADMIN_EMAIL: z.preprocess((val) => val || undefined, z.string().email().toLowerCase().optional()),
  ADMIN_PASSWORD: z.preprocess((val) => val || undefined, z.string().min(12).optional()),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  STORAGE_PATH: z.string().default('/data/uploads'),
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('noreply@cardova.app'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  /** Hostname that serves public cards (cardova.net/username). */
  PUBLIC_CARD_HOST: z.string().default('cardova.net'),
  // Login/register attempts allowed per IP every 15 minutes.
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.preprocess(
    (val) => (val === '' || val === undefined ? 'production' : val),
    z.enum(['development', 'production', 'test']),
  ),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const missing = Object.entries(errors)
      .map(([key, msgs]) => `  ${key}: ${msgs?.join(', ')}`)
      .join('\n');
    console.error('Environment validation failed:\n' + missing);
    process.exit(1);
  }
  return result.data;
}

export const env = validateEnv();
