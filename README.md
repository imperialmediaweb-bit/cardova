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
- [Plans](#plans)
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
      middleware/   Auth, plan feature and admin checks, CORS, error handling
      modules/      One folder per feature: router, controller, service, schema
      jobs/         Email queue and worker
      utils/        Email, QR, vCard, image storage, webhooks
    tests/          API tests
  web/
    src/
      api/          Typed calls to the API, one file per feature
      components/   UI grouped by feature: card, dashboard, public-card, company, ui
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

| Feature         | Variables                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Payments        | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                                                    |
| Admin account   | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters): created with admin rights at startup          |
| Emails          | `RESEND_API_KEY`, or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`; sender in `EMAIL_FROM` |
| AI writing      | At least one of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`                         |
| Uploaded images | `CLOUDINARY_URL`, or a folder that survives deploys in `STORAGE_PATH` (default `/data/uploads`) |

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

1. Set `STRIPE_SECRET_KEY`. Products, prices and coupons need no setup in Stripe: the app creates them
   from the plans in the admin panel.
2. Under **Developers → Webhooks** add the endpoint `https://YOUR-DOMAIN/api/stripe/webhook` with the
   events `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`.
3. Copy its signing secret to `STRIPE_WEBHOOK_SECRET`.
4. Under **Settings → Billing → Customer portal** save the default settings once, so customers can
   update their card and download invoices. Leave switching plans off there: the Billing page does
   it and checks the card limit.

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

## Plans

| Plan     | Cards     | Monthly | Yearly  |
| -------- | --------- | ------- | ------- |
| Free     | 1         | $0      | $0      |
| Plus     | 10        | $9.99   | $99.99  |
| Turbo    | 30        | $29.99  | $299.99 |
| Business | Unlimited | $49.99  | $499.99 |

Plans are rows in the `Plan` table. A migration adds these four; after that they are managed in
**Admin → Plans**: create, edit, activate or deactivate a plan and change its prices, card limit and
features.

- Every plan has the QR code, vCard, NFC, lead form, analytics, 3 themes and 10 AI generations. The
  switchable features are listed in `apps/api/src/modules/plans/features.ts`; all paid plans start
  with all of them.
- A new price applies to new subscriptions. A new card limit or feature applies to everyone on the plan
  at once.
- A deactivated plan cannot be bought, but the accounts on it keep it.
- Customers upgrade, downgrade, cancel and resume from the Billing page. Upgrades are charged for the
  rest of the period at once; downgrades leave a credit.
- When a plan ends, the oldest cards within the new limit stay online. The rest are hidden from the
  public, not deleted, and come back after an upgrade.

### Companies

An owner on a plan with the `teams` feature creates one private company workspace at `/company`.

- **Slots.** Company cards belong to the owner's account and count against the owner's plan.
- **Employees** are invited by email or by link. They see only the cards assigned to them and may do what
  their permissions allow (`apps/api/src/modules/company/permissions.ts`).
- **Replacing someone.** Removing or deactivating an employee takes their card offline. The card keeps its
  address, QR code and leads, and can be given to the next person without using another slot.
- **Links.** The emailed link proves the address, so a new person joins at once. A link copied by hand does
  not, so that person confirms their email first and then accepts inside their account.
- **Plan features.** `multi_admin` and `departments` start with Turbo; `locations` and
  `advanced_permissions` with Business.
- **When the plan ends**, the workspace closes and cards over the limit are hidden. Nothing is deleted.
- Platform admins manage every company from Admin, Companies.

## API overview

All routes start with `/api`. Signed-in routes expect `Authorization: Bearer <access token>`; the
refresh token travels in an HTTP-only cookie. Each router lives in `apps/api/src/modules`.

| Route        | What it covers                                                           | Access                                      |
| ------------ | ------------------------------------------------------------------------ | ------------------------------------------- |
| `/auth`      | Register, verify email, log in and out, refresh, password reset          | Public                                      |
| `/public`    | Public card data and click tracking                                      | Public                                      |
| `/directory` | Search of published cards                                                | Public                                      |
| `/card`      | Cards, avatar and gallery uploads, QR code, vCard, custom domain check   | Signed in                                   |
| `/plans`     | Plans on sale                                                            | Public                                      |
| `/leads`     | Messages from the lead form                                              | Signed in; sending is public                |
| `/analytics` | Views, sources and clicks                                                | Signed in                                   |
| `/ai`        | Bio, services and business content                                       | Signed in                                   |
| `/company`   | Company, employees, invitations, cards, departments, leads and analytics | Signed in; creating needs a plan with teams |
| `/settings`  | Profile, password, sessions, account deletion                            | Signed in                                   |
| `/stripe`    | Checkout, plan changes, billing portal, webhook                          | Signed in; webhook is signed                |
| `/admin`     | Statistics, customers, companies, plans, coupons                         | Admin                                       |
| `/health`    | Status check for hosting                                                 | Public                                      |

## License

MIT
