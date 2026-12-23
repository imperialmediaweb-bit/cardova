// Simulated Stripe for the test site: subscriptions, renewals, coupons and signed webhooks. No real payments.
const { createRequire } = require('module');
const http = require('http');
const load = createRequire(__dirname + '/../apps/api/');
const qs = load('qs');
const Stripe = load('stripe');
const { PrismaClient } = load('@prisma/client');

const APP = 'http://localhost:4500/api/stripe/webhook';
const PORT = 12800;
const LIVE = ['active', 'trialing', 'past_due'];
const signer = new Stripe('sk_test_x');
const prisma = new PrismaClient();

/** Customers, products, subscriptions, invoices, checkout sessions, coupons and promotion codes. */
let db = { customers: {}, products: {}, subs: {}, inv: {}, sess: {}, coupons: {}, promos: {} };
let counter = 0;
const newId = (prefix) => `${prefix}_${++counter}${Date.now()}`;
const now = () => Math.floor(Date.now() / 1000);
const num = (value) => (value ? Number(value) : null);

// ---------------------------------------------------------------- Memory across deploys

async function restore() {
  await prisma.$executeRawUnsafe('CREATE SCHEMA IF NOT EXISTS simulator');
  await prisma.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS simulator.state (id int PRIMARY KEY, data jsonb NOT NULL)',
  );
  const [row] = await prisma.$queryRawUnsafe('SELECT data FROM simulator.state WHERE id = 1');
  if (row) {
    db = row.data;
    return;
  }
  // First start with this version: take over what the app already knows.
  const users = await prisma.user.findMany({
    where: { stripeCustomerId: { not: null } },
    include: { subscriptions: true },
  });
  for (const user of users) {
    const customer = user.stripeCustomerId;
    db.customers[customer] = { id: customer, email: user.email, name: user.name };
    for (const sub of user.subscriptions) {
      const price_data = {
        product: `cardova_${sub.planId}`,
        unit_amount: sub.amount,
        recurring: { interval: sub.interval },
      };
      db.subs[sub.id] = {
        id: sub.id,
        customer,
        status: sub.status,
        cancel_at_period_end: sub.cancelAtPeriodEnd,
        current_period_end: Math.floor(sub.currentPeriodEnd / 1000),
        items: { data: [{ id: newId('si'), price: priceOf(price_data) }] },
      };
    }
  }
}

let saving;
function save() {
  clearTimeout(saving);
  saving = setTimeout(() => {
    prisma
      .$executeRawUnsafe(
        `INSERT INTO simulator.state VALUES (1, $1::jsonb)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        JSON.stringify(db),
      )
      .catch((err) => console.error('Simulator state not saved:', err.message));
  }, 200);
}

// ---------------------------------------------------------------- Stripe behaviour

const priceOf = (data) => ({
  id: newId('price'),
  product: data.product,
  unit_amount: Number(data.unit_amount),
  recurring: { interval: data.recurring.interval },
});
const listPrice = (sub) => sub.items.data[0].price;
const isLive = (sub) => LIVE.includes(sub.status);

/** The end of the next month or year, counted from `from`. */
function nextPeriodEnd(from, interval) {
  const date = new Date(from * 1000);
  if (interval === 'year') date.setUTCFullYear(date.getUTCFullYear() + 1);
  else date.setUTCMonth(date.getUTCMonth() + 1);
  return Math.floor(date / 1000);
}

function discounted(amount, coupon) {
  if (!coupon) return amount;
  const off = coupon.percent_off
    ? Math.round((amount * coupon.percent_off) / 100)
    : coupon.amount_off;
  return Math.max(0, amount - off);
}

function findPromo(code) {
  const wanted = String(code || '').trim().toUpperCase();
  return Object.values(db.promos).find(
    (promo) =>
      promo.code.toUpperCase() === wanted &&
      promo.active &&
      (!promo.max_redemptions || promo.times_redeemed < promo.max_redemptions) &&
      (!promo.expires_at || promo.expires_at > now()),
  );
}

/** Works out what one invoice costs, using up coupon months and credit. */
function createInvoice(sub, reason) {
  let amount = listPrice(sub).unit_amount;
  if (sub.discount) {
    amount = discounted(amount, sub.discount.coupon);
    if (sub.discount.left !== null && --sub.discount.left <= 0) delete sub.discount;
  }
  const customer = db.customers[sub.customer] || {};
  const credit = Math.min(customer.credit || 0, amount);
  if (credit) customer.credit -= credit;
  const invoice = {
    id: newId('in'),
    customer: sub.customer,
    subscription: sub.id,
    status: 'open',
    amount_due: amount - credit,
    amount_paid: 0,
    billing_reason: reason,
    lines: { data: [{ price: listPrice(sub) }] },
  };
  return (db.inv[invoice.id] = invoice);
}

function pay(invoice) {
  invoice.status = 'paid';
  invoice.amount_paid = invoice.amount_due;
}

async function webhook(type, object) {
  const payload = JSON.stringify({ id: newId('evt'), type, data: { object: { id: object.id } } });
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: 'whsec_local' });
  const res = await fetch(APP, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    body: payload,
  });
  if (!res.ok) console.error(`Webhook ${type} answered ${res.status}`);
}

/** Pays a checkout. A session is good for one subscription, however often this is called. */
async function completeCheckout(session, code) {
  if (session.status !== 'open') return;
  session.status = 'complete';
  const promo = code ? findPromo(code) : null;
  const price = priceOf(Object.values(session.line_items)[0].price_data);
  const sub = {
    id: newId('sub'),
    customer: session.customer,
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: nextPeriodEnd(now(), price.recurring.interval),
    items: { data: [{ id: newId('si'), price }] },
  };
  if (promo) {
    promo.times_redeemed += 1;
    const { duration, duration_in_months } = promo.coupon;
    const left = duration === 'once' ? 1 : duration === 'repeating' ? duration_in_months : null;
    sub.discount = { coupon: promo.coupon, code: promo.code, left };
  }
  db.subs[sub.id] = sub;
  const invoice = createInvoice(sub, 'subscription_create');
  pay(invoice);
  await webhook('customer.subscription.created', sub);
  await webhook('invoice.paid', invoice);
}

/** A renewal date arrives and the card works, or an overdue invoice is paid at last. */
async function renew(sub) {
  let invoice = Object.values(db.inv).find((i) => i.subscription === sub.id && i.status === 'open');
  if (!invoice) {
    sub.current_period_end = nextPeriodEnd(
      sub.current_period_end,
      listPrice(sub).recurring.interval,
    );
    invoice = createInvoice(sub, 'subscription_cycle');
  }
  pay(invoice);
  sub.status = 'active';
  await webhook('customer.subscription.updated', sub);
  await webhook('invoice.paid', invoice);
}

/** A renewal date arrives and the card is declined; again for every later try. */
async function fail(sub) {
  let invoice = Object.values(db.inv).find((i) => i.subscription === sub.id && i.status === 'open');
  if (!invoice) {
    sub.current_period_end = nextPeriodEnd(
      sub.current_period_end,
      listPrice(sub).recurring.interval,
    );
    invoice = createInvoice(sub, 'subscription_cycle');
  }
  sub.status = 'past_due';
  await webhook('customer.subscription.updated', sub);
  await webhook('invoice.payment_failed', invoice);
}

async function end(sub) {
  sub.status = 'canceled';
  await webhook('customer.subscription.deleted', sub);
}

// ---------------------------------------------------------------- HTTP

const missing = (what) => [
  404,
  { error: { type: 'invalid_request_error', code: 'resource_missing', message: `No such ${what}` } },
];
const list = (data, url) => [200, { object: 'list', data, has_more: false, url }];

/** Buttons of the test pages. */
async function control(action, id, query) {
  if (action === 'dump') return [200, db];
  if (action === 'pay') {
    const session = db.sess[id];
    if (!session) return missing('checkout session');
    await completeCheckout(session, query.get('code'));
    return [200, { url: session.success_url, status: session.status }];
  }
  if (action === 'promo') {
    const promo = findPromo(id);
    return promo ? [200, promo] : missing('promotion code');
  }
  const sub = db.subs[id];
  if (!sub || !isLive(sub)) return missing('subscription');
  await { renew, fail, end }[action](sub);
  return [200, sub];
}

/** The part of the Stripe API the app uses. */
async function api(method, [resource, ...rest], query, data) {
  const isPost = method === 'POST';
  if (resource === 'checkout') {
    const [, id, action] = rest;
    if (action === 'expire') {
      const session = db.sess[id];
      if (!session) return missing('checkout session');
      if (session.status === 'open') session.status = 'expired';
      return [200, session];
    }
    if (!isPost) {
      const found = Object.values(db.sess).filter(
        (s) => s.customer === query.get('customer') && s.status === query.get('status'),
      );
      return list(found, '/v1/checkout/sessions');
    }
    const session = { id: newId('cs'), status: 'open', ...data };
    session.url = `${process.env.PUB}/test-pay/${session.id}`;
    return [200, (db.sess[session.id] = session)];
  }

  const [id] = rest;
  switch (resource) {
    case 'customers': {
      const customer = { id: newId('cus'), ...data };
      return [200, (db.customers[customer.id] = customer)];
    }
    case 'products':
      if (id) return db.products[id] ? [200, Object.assign(db.products[id], data)] : missing('product');
      if (db.products[data.id]) {
        const error = { type: 'invalid_request_error', code: 'resource_already_exists' };
        return [400, { error: { ...error, message: 'Product already exists' } }];
      }
      return [200, (db.products[data.id] = { ...data })];
    case 'billing_portal':
      return [200, { id: newId('bps'), url: `${process.env.PUB}/test-billing` }];
    case 'invoices':
      return db.inv[id] ? [200, db.inv[id]] : missing('invoice');
    case 'subscriptions': {
      if (!id) {
        const found = Object.values(db.subs).filter(
          (s) => s.customer === query.get('customer') && s.status !== 'canceled',
        );
        return list(found, '/v1/subscriptions');
      }
      const sub = db.subs[id];
      if (!sub) return missing('subscription');
      if (method === 'DELETE') {
        if (!isLive(sub)) return missing('subscription');
        const customer = db.customers[sub.customer];
        if (data.prorate === 'true' && customer) {
          // Simplified: the whole last payment comes back as credit.
          const paid = Object.values(db.inv).filter((i) => i.subscription === id).pop();
          customer.credit = (customer.credit || 0) + (paid?.amount_paid || 0);
        }
        await end(sub);
      } else if (isPost) {
        if (data.cancel_at_period_end !== undefined) {
          sub.cancel_at_period_end = data.cancel_at_period_end === 'true';
        }
        if (data.items) {
          const price = priceOf(Object.values(data.items)[0].price_data);
          const { interval } = listPrice(sub).recurring;
          sub.items.data[0].price = price;
          // Stripe starts a new period today when monthly turns yearly or back.
          if (interval !== price.recurring.interval) {
            sub.current_period_end = nextPeriodEnd(now(), price.recurring.interval);
          }
        }
        webhook('customer.subscription.updated', sub);
      }
      return [200, sub];
    }
    case 'coupons': {
      const coupon = {
        id: newId('co'),
        percent_off: num(data.percent_off),
        amount_off: num(data.amount_off),
        duration: data.duration,
        duration_in_months: num(data.duration_in_months),
      };
      return [200, (db.coupons[coupon.id] = coupon)];
    }
    case 'promotion_codes': {
      if (!isPost) {
        const code = query.get('code');
        const found = Object.values(db.promos).filter((p) => !code || (p.code === code && p.active));
        return list(found, '/v1/promotion_codes');
      }
      if (id) return [200, Object.assign(db.promos[id], { active: data.active === 'true' })];
      const promo = {
        id: newId('promo'),
        code: data.code,
        active: true,
        coupon: db.coupons[data.coupon],
        times_redeemed: 0,
        max_redemptions: num(data.max_redemptions),
        expires_at: num(data.expires_at),
      };
      return [200, (db.promos[promo.id] = promo)];
    }
    default:
      return missing(resource);
  }
}

const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const url = new URL(req.url, 'http://x');
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  let answer;
  try {
    // Stripe's client sends the options of a DELETE in the address.
    const data = qs.parse(body || url.search.slice(1), { depth: 9 });
    answer =
      parts[0] === 'v1'
        ? await api(req.method, parts.slice(1), url.searchParams, data)
        : await control(parts[0], parts[1], url.searchParams);
  } catch (err) {
    console.error('Simulator error:', err);
    answer = [500, { error: { message: err.message } }];
  }
  res.writeHead(answer[0], { 'content-type': 'application/json' });
  res.end(JSON.stringify(answer[1]));
  if (parts[0] !== 'dump') save();
});

restore()
  .catch((err) => console.error('Simulator state not restored:', err.message))
  .then(() => server.listen(PORT));
