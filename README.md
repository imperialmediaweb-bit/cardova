# Cardova

**Your digital business card. Share it everywhere.**

Cardova gives every user a digital business card at `cardova.net/username`: contact details, links,
services, opening hours, a gallery and a lead form, shared by QR code, NFC tag, link or email
signature. Owners see how many people opened the card, where they came from and what they tapped.

- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Commands](#commands)
- [Environment variables](#environment-variables)
- [Deploy to Railway](#deploy-to-railway)
- [Stripe setup](#stripe-setup)
- [Testing](#testing)
- [Free vs Pro](#free-vs-pro)
- [API overview](#api-overview)

## Tech stack

| Part     | Built with                                                                 |
| -------- | -------------------------------------------------------------------------- |
| Web app  | React 18, TypeScript, Vite, Tailwind CSS, React Query, Zustand             |
| API      | Node.js 20, Express, TypeScript, Prisma, Zod                               |
| Data     | PostgreSQL; Redis for the email queue (optional)                           |
| Services | Stripe, OpenAI / Anthropic / Gemini, Resend or SMTP, Cloudinary (optional) |
| Tests    | Vitest + Supertest (API), Playwright (browser)                             |

## Project structure

```
apps/
  api/
    prisma/         Database schema, migrations and seed
    scripts/        Migration runner used on deploy
    src/
      config/       Environment, database, Redis, Stripe and AI clients
      middleware/   Auth, Pro and admin checks, CORS, error handling
      modules/      One folder per feature: router, controller, service, schema
      jobs/         Email queue and worker
      utils/        Email, QR, vCard, image storage, webhooks
    tests/          API tests
  web/
    src/
      api/          Typed calls to the API, one file per feature
      components/   UI grouped by feature: card, dashboard, public-card, team, ui
      config/       Site address helpers
      hooks/        Shared React hooks
      lib/          Small browser helpers
      pages/        One file per route
      stores/       Signed-in user state
e2e/                Browser tests
```

In production a single service runs everything: the API also serves the built web app.

## Run it locally

You need Node.js 20+ and PostgreSQL. With Docker:
`docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:16`

```bash
# 1. Install
git clone https://github.com/imperialmediaweb-bit/cardova.git
cd cardova
npm install

# 2. Configure
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

In `apps/api/.env` set at least:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/cardova
JWT_ACCESS_SECRET=...    # openssl rand -hex 32
JWT_REFRESH_SECRET=...   # openssl rand -hex 32
CLIENT_URL=http://localhost:5173
STORAGE_PATH=./uploads
NODE_ENV=development
```

Delete the lines for services you don't have yet (Redis, Stripe, AI, email, Cloudinary): the app
runs without them and only those features are unavailable.

In `apps/web/.env` set `VITE_API_URL=http://localhost:3000`.

```bash
# 3. Create the database tables
cd apps/api
npx prisma generate
npx prisma migrate deploy
cd ../..

# 4. Start, in two terminals
npm run dev:api   # http://localhost:3000
npm run dev:web   # http://localhost:5173
```

The API creates demo accounts and an admin account when it starts (`seedDemoAccounts` in
`apps/api/src/index.ts`). **Change the admin password before opening your own site to the public.**

## Commands

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev:api`   | Start the API and restart it on changes       |
| `npm run dev:web`   | Start the web app with live reload            |
| `npm run build:api` | Compile the API                               |
| `npm run build:web` | Type-check and build the web app              |
| `npm run lint`      | Check the code with ESLint                    |
| `npm run format`    | Format the code with Prettier                 |
| `npm test`          | Run the API tests                             |
| `npm run test:e2e`  | Run the browser tests on the production build |

## Environment variables

### API (`apps/api/.env`)

Required:

| Variable             | Description                                                 |
| -------------------- | ----------------------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL connection string                                |
| `JWT_ACCESS_SECRET`  | Signs access tokens, min 16 characters                      |
| `JWT_REFRESH_SECRET` | Signs refresh tokens, min 16 characters                     |
| `CLIENT_URL`         | Address of the web app, used in emails and Stripe redirects |

Needed for the feature to work:

| Feature         | Variables                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------- |
| Payments        | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MONTHLY_PRICE_ID`, `STRIPE_LIFETIME_PRICE_ID` |
| Emails          | `RESEND_API_KEY`, or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`; sender in `EMAIL_FROM`     |
| AI writing      | At least one of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`                             |
| Uploaded images | `CLOUDINARY_URL`, or a folder that survives deploys in `STORAGE_PATH` (default `/data/uploads`)     |

Optional:

| Variable              | Default       | Description                                           |
| --------------------- | ------------- | ----------------------------------------------------- |
| `REDIS_URL`           | none          | Queues emails; without it they are sent straight away |
| `PUBLIC_CARD_HOST`    | `cardova.net` | Host used in public card links and QR codes           |
| `AUTH_RATE_LIMIT_MAX` | `20`          | Login and register attempts per IP every 15 minutes   |
| `PORT`                | `3000`        | Port the API listens on                               |
| `NODE_ENV`            | `production`  | `development`, `production` or `test`                 |

### Web (`apps/web/.env`)

Read when the web app is built, so rebuild after changing them.

| Variable           | Description                                                              |
| ------------------ | ------------------------------------------------------------------------ |
| `VITE_API_URL`     | API address. Leave empty in production, where the API serves the web app |
| `VITE_PUBLIC_HOST` | Host shown in public card links (default `cardova.net`)                  |

## Deploy to Railway

`railway.toml` in the root holds the build and start commands, so one service is enough:

1. Create a project on [railway.app](https://railway.app) and add **PostgreSQL**. Add **Redis** if you want queued emails.
2. Add a service from this GitHub repo and keep the root directory as it is.
3. Add the API variables above. Reference `DATABASE_URL` and `REDIS_URL` from the two databases.
4. If you don't use Cloudinary, attach a **volume** mounted at `/data/uploads`, otherwise uploaded images are lost on every deploy.
5. Add your domain under **Settings → Networking**. On a domain other than cardova.net also set `CLIENT_URL`, `PUBLIC_CARD_HOST` and `VITE_PUBLIC_HOST`.

Every push to the connected branch deploys. Pending database migrations are applied on start by
`apps/api/scripts/migrate.mjs`.

To change the database: edit `apps/api/prisma/schema.prisma`, run
`npx prisma migrate dev --name <change>` in `apps/api` and commit the new folder in
`prisma/migrations`.

## Stripe setup

1. In Stripe, open **Product catalog** and create two products:
   - **Cardova Pro Monthly**: recurring, $5 per month
   - **Cardova Pro Lifetime**: one-time, $19
2. Copy their price IDs to `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_LIFETIME_PRICE_ID`.
3. Under **Developers → Webhooks** add the endpoint `https://YOUR-DOMAIN/api/stripe/webhook` with the
   events `checkout.session.completed`,
   `invoice.payment_failed`, `customer.subscription.updated` and `customer.subscription.deleted`.
4. Copy its signing secret to `STRIPE_WEBHOOK_SECRET`.

To receive webhooks locally, run
`stripe listen --forward-to localhost:3000/api/stripe/webhook` and use the secret it prints.

Test cards (any future date, any CVC): `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is
declined, `4000 0025 0000 3155` asks for 3D Secure.

## Testing

Both suites use a real PostgreSQL database and **wipe it**, so give them their own:

```bash
createdb cardova_test
export TEST_DATABASE_URL=postgresql://USER:PASS@localhost:5432/cardova_test
export E2E_DATABASE_URL=$TEST_DATABASE_URL
(cd apps/api && DATABASE_URL=$TEST_DATABASE_URL npx prisma migrate deploy)

npm test                              # API tests

npm run build:api && npm run build:web
npx playwright install chromium       # first time only
npm run test:e2e                      # browser tests
```

Don't run the two suites at the same time: they share the database.

## Free vs Pro

| Feature                                 | Free  | Pro       |
| --------------------------------------- | ----- | --------- |
| Digital cards                           | 1     | 10        |
| Social links, QR code, vCard, lead form | Yes   | Yes       |
| Analytics                               | Yes   | Yes       |
| Themes                                  | 3     | 6         |
| AI generations                          | 10    | Unlimited |
| Improve bio with AI                     | No    | Yes       |
| Custom domain                           | No    | Yes       |
| Teams                                   | No    | Yes       |
| "Powered by Cardova" on the card        | Shown | Hidden    |

## API overview

All routes start with `/api`. Signed-in routes expect `Authorization: Bearer <access token>`; the
refresh token travels in an HTTP-only cookie. Each router lives in `apps/api/src/modules`.

| Route        | What it covers                                                         | Access                       |
| ------------ | ---------------------------------------------------------------------- | ---------------------------- |
| `/auth`      | Register, verify email, log in and out, refresh, password reset        | Public                       |
| `/public`    | Public card data and click tracking                                    | Public                       |
| `/directory` | Search of published cards                                              | Public                       |
| `/card`      | Cards, avatar and gallery uploads, QR code, vCard, custom domain check | Signed in                    |
| `/leads`     | Messages from the lead form                                            | Signed in; sending is public |
| `/analytics` | Views, sources and clicks                                              | Signed in                    |
| `/ai`        | Bio, services and business content                                     | Signed in                    |
| `/team`      | Team, members and invitations                                          | Signed in; creating is Pro   |
| `/settings`  | Profile, password, sessions, account deletion                          | Signed in                    |
| `/stripe`    | Checkout, billing portal, webhook                                      | Signed in; webhook is signed |
| `/admin`     | Statistics and user management                                         | Admin                        |
| `/health`    | Status check for hosting                                               | Public                       |

## License

MIT
