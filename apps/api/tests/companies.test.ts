import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { setUserPlan } from '../src/modules/plans/cardLimit';
import { createUser, PASSWORD, resetDatabase, TestUser } from './helpers';

beforeAll(resetDatabase);

type Method = 'get' | 'post' | 'put' | 'delete';
const call = (user: TestUser, method: Method, path: string, body?: object) =>
  request(app)[method](`/api/company${path}`).set(user.auth).send(body);
const ok = async (...args: Parameters<typeof call>) => {
  const res = await call(...args);
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  return res.body.data;
};

async function openCompany(plan: string, name = 'Acme') {
  const owner = await createUser({ plan });
  await ok(owner, 'post', '', { name });
  return owner;
}

const tokenOf = (link: string) => link.split('/').pop()!;

/** Invites a new person and accepts from their account. */
async function hire(owner: TestUser, extra: object = {}) {
  const user = await createUser();
  const { link } = await ok(owner, 'post', '/invites', {
    email: user.email,
    name: 'Employee',
    ...extra,
  });
  await ok(user, 'post', `/join/${tokenOf(link)}`);
  const member = await prisma.companyMember.findUniqueOrThrow({
    where: { userId: user.id },
    include: { cards: true },
  });
  return { user, member, card: member.cards[0] };
}

const publicStatus = async (username: string) =>
  (await request(app).get(`/api/public/${username}`)).status;

describe('opening a company', () => {
  it('needs a paid plan and allows one company per account', async () => {
    const free = await createUser();
    await call(free, 'post', '', { name: 'Nope' }).expect(403);
    const owner = await openCompany('plus');
    await call(owner, 'post', '', { name: 'Second' }).expect(409);
    const company = await ok(owner, 'get', '');
    expect(company.me).toMatchObject({ role: 'owner', isManager: true });
    expect(company.features).toMatchObject({ multiAdmin: false, locations: false });
  });

  it('has nothing to show people without a company', async () => {
    const user = await createUser();
    expect(await ok(user, 'get', '')).toBeNull();
    await call(user, 'get', '/members').expect(404);
  });
});

describe('invitations', () => {
  it('gives the same answer for known and unknown addresses', async () => {
    const owner = await openCompany('plus');
    const known = await createUser();
    const a = await ok(owner, 'post', '/invites', { email: known.email, name: 'A' });
    const b = await ok(owner, 'post', '/invites', { email: 'ghost@example.com', name: 'B' });
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    await call(owner, 'post', '/invites', { email: known.email, name: 'A' }).expect(409);
  });

  it('lets a new person create an account and join with their card', async () => {
    const owner = await openCompany('plus', 'Join Co');
    const { link, invite } = await ok(owner, 'post', '/invites', {
      email: 'New.Person@example.com',
      name: 'New Person',
      jobTitle: 'Sales',
      cardId: 'new',
    });
    expect(await publicStatus(invite.card.username)).toBe(404);

    const path = `/api/company/join/${tokenOf(link)}`;
    const preview = await request(app).get(path).expect(200);
    expect(preview.body.data).toMatchObject({ companyName: 'Join Co' });
    await request(app).post(`${path}/register`).send({ name: 'N', password: 'weak' }).expect(400);
    await request(app)
      .post(`${path}/register`)
      .send({ name: 'New Person', password: PASSWORD })
      .expect(201);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'new.person@example.com', password: PASSWORD })
      .expect(200);
    const auth = { Authorization: `Bearer ${login.body.data.accessToken}` };
    const cards = await request(app).get('/api/card').set(auth).expect(200);
    expect(cards.body.data).toHaveLength(1);
    expect(cards.body.data[0].companyWorkspace.name).toBe('Join Co');
    expect(await publicStatus(invite.card.username)).toBe(200);
    await request(app).get(path).expect(404);
  });

  it('refuses other people, expired links and replaced links', async () => {
    const owner = await openCompany('plus');
    const invited = await createUser();
    const stranger = await createUser();
    const first = await ok(owner, 'post', '/invites', { email: invited.email, name: 'I' });
    await call(stranger, 'post', `/join/${tokenOf(first.link)}`).expect(403);
    expect(await ok(stranger, 'get', '/my-invites')).toHaveLength(0);
    await call(stranger, 'post', `/my-invites/${first.invite.id}/accept`).expect(404);
    await call(stranger, 'delete', `/my-invites/${first.invite.id}`).expect(404);

    const second = await ok(owner, 'post', `/invites/${first.invite.id}/resend`);
    await call(invited, 'post', `/join/${tokenOf(first.link)}`).expect(404);
    await prisma.companyInvite.update({
      where: { id: first.invite.id },
      data: { expiresAt: new Date(0) },
    });
    await call(invited, 'post', `/join/${tokenOf(second.link)}`).expect(404);
    expect(await ok(invited, 'get', '/my-invites')).toHaveLength(0);
  });

  it('can be declined from the link, without an account', async () => {
    const owner = await openCompany('plus');
    const invite = { email: 'no.thanks@example.com', name: 'N', cardId: 'new' };
    const { link } = await ok(owner, 'post', '/invites', invite);
    const path = `/api/company/join/${tokenOf(link)}`;
    await request(app).delete(path).expect(200);
    await request(app).get(path).expect(404);
    expect(await ok(owner, 'get', '/invites')).toHaveLength(0);
    // The company may ask again.
    await ok(owner, 'post', '/invites', { ...invite, cardId: null });
  });

  it('can be accepted or declined from the account', async () => {
    const owner = await openCompany('plus');
    const user = await createUser();
    await ok(owner, 'post', '/invites', { email: user.email, name: 'I' });
    const [mine] = await ok(user, 'get', '/my-invites');
    await ok(user, 'delete', `/my-invites/${mine.id}`);
    await ok(owner, 'post', '/invites', { email: user.email, name: 'I' });
    const [again] = await ok(user, 'get', '/my-invites');
    await ok(user, 'post', `/my-invites/${again.id}/accept`);
    expect((await ok(user, 'get', '')).me.role).toBe('employee');
    await ok(user, 'post', '/leave');
    await call(owner, 'post', '/leave').expect(400);
  });
});

describe('company cards', () => {
  it('count toward the plan, and replacing an employee uses no extra slot', async () => {
    const owner = await openCompany('plus');
    const first = await hire(owner, { cardId: 'new' });
    for (let i = 0; i < 9; i += 1) await ok(owner, 'post', '/cards', { displayName: `Card ${i}` });
    await call(owner, 'post', '/cards', { displayName: 'One too many' }).expect(403);
    await request(app).post('/api/card').set(owner.auth).send({}).expect(403);

    await prisma.card.update({
      where: { id: first.card.id },
      data: { bio: 'Old bio', socialLinks: { phone: '123' } },
    });
    await ok(owner, 'delete', `/members/${first.member.id}`);
    expect(await publicStatus(first.card.username)).toBe(404);
    await request(app).get(`/api/card/${first.card.id}`).set(first.user.auth).expect(404);

    const second = await hire(owner);
    await ok(owner, 'put', `/cards/${first.card.id}/assign`, {
      memberId: second.member.id,
      reset: true,
    });
    const page = await request(app).get(`/api/public/${first.card.username}`).expect(200);
    expect(page.body.data).toMatchObject({ displayName: 'Employee', bio: '', socialLinks: {} });
    expect(await prisma.card.count({ where: { userId: owner.id } })).toBe(10);
  });

  it('can be handed to an invited person without the details of the previous one', async () => {
    const owner = await openCompany('plus');
    const first = await hire(owner, { cardId: 'new' });
    await prisma.card.update({
      where: { id: first.card.id },
      data: { bio: 'Old bio', avatarUrl: '/uploads/avatars/old.png' },
    });
    await ok(owner, 'delete', `/members/${first.member.id}`);
    await hire(owner, { cardId: first.card.id, resetCard: true });
    const page = await request(app).get(`/api/public/${first.card.username}`).expect(200);
    expect(page.body.data).toMatchObject({ displayName: 'Employee', bio: '', avatarUrl: null });
  });

  it('store uploaded logos as images whatever the file is called', async () => {
    const owner = await openCompany('plus');
    const upload = (contentType: string) =>
      request(app)
        .post('/api/company/logo')
        .set(owner.auth)
        .attach('logo', Buffer.from('<script>1</script>'), { filename: 'page.html', contentType });
    expect((await upload('image/png').expect(200)).body.data.logoUrl).toMatch(/\.png$/);
    await upload('image/svg+xml').expect(400);
  });

  it('go offline when the employee is deactivated and return afterwards', async () => {
    const owner = await openCompany('plus');
    const { user, member, card } = await hire(owner, { cardId: 'new' });
    await ok(owner, 'put', `/members/${member.id}`, { active: false });
    expect(await publicStatus(card.username)).toBe(404);
    await request(app).put(`/api/card/${card.id}`).set(user.auth).send({ bio: 'x' }).expect(404);
    expect(await ok(user, 'get', '')).toBeNull();
    await ok(owner, 'put', `/members/${member.id}`, { active: true });
    expect(await publicStatus(card.username)).toBe(200);
  });

  it('let employees change only what they were allowed to', async () => {
    const owner = await openCompany('plus');
    const { user, member, card } = await hire(owner, { cardId: 'new' });
    const edit = (body: object) =>
      request(app).put(`/api/card/${card.id}`).set(user.auth).send(body);
    await prisma.card.update({
      where: { id: card.id },
      data: { webhookUrl: 'https://hooks.example.com/secret' },
    });

    const mine = await request(app).get(`/api/card/${card.id}`).set(user.auth).expect(200);
    expect(mine.body.data.webhookUrl).toBeNull();
    // Saving the whole form back, as the editor does, keeps what is hidden.
    const { username, theme, isPublished, webhookUrl, webhookEvents, socialLinks } = mine.body.data;
    await edit({
      ...{ username, theme, isPublished, webhookUrl, webhookEvents, socialLinks },
      bio: 'Hello',
    }).expect(200);
    const saved = await prisma.card.findUniqueOrThrow({ where: { id: card.id } });
    expect(saved).toMatchObject({ bio: 'Hello', webhookUrl: 'https://hooks.example.com/secret' });

    await edit({ theme: 'bold' }).expect(403);
    await edit({ isPublished: false }).expect(403);
    await edit({ username: 'taken-over' }).expect(403);
    await edit({ customDomain: 'evil.example.com' }).expect(403);
    await request(app).delete(`/api/card/${card.id}`).set(user.auth).expect(403);

    await ok(owner, 'put', `/members/${member.id}`, { permissions: ['change_design'] });
    await edit({ theme: 'bold' }).expect(200);
    await edit({ bio: 'No longer' }).expect(403);
    await request(app).get(`/api/leads?cardId=${card.id}`).set(user.auth).expect(403);
    await request(app).get(`/api/analytics/views?cardId=${card.id}`).set(user.auth).expect(403);
  });

  it('show the company branding and forced theme', async () => {
    const owner = await openCompany('plus', 'Brand Co');
    const { user, card } = await hire(owner, { cardId: 'new' });
    await ok(owner, 'put', '', { primaryColor: '#112233', cardTheme: 'glass' });
    await call(owner, 'put', '', { primaryColor: 'red' }).expect(400);
    await call(owner, 'put', '', { website: 'javascript:alert(1)' }).expect(400);
    const logo = await request(app)
      .post('/api/company/logo')
      .set(owner.auth)
      .attach('logo', Buffer.from('x'), { filename: 'evil.html', contentType: 'image/png' })
      .expect(200);
    expect(logo.body.data.logoUrl).toMatch(/\.png$/);
    await request(app)
      .post('/api/company/logo')
      .set(owner.auth)
      .attach('logo', Buffer.from('<svg/>'), { filename: 'a.svg', contentType: 'image/svg+xml' })
      .expect(400);

    // An employee allowed to change the design is told, not shown a change that has no effect.
    await prisma.companyMember.update({
      where: { userId: user.id },
      data: { permissions: ['edit_card', 'change_design'] },
    });
    const theme = await request(app)
      .put(`/api/card/${card.id}`)
      .set(user.auth)
      .send({ theme: 'bold' })
      .expect(409);
    expect(theme.body.message).toContain('company sets the theme');
    await request(app)
      .put(`/api/card/${card.id}`)
      .set(user.auth)
      .send({ theme: card.theme, title: 'Chef' })
      .expect(200);

    const page = await request(app).get(`/api/public/${card.username}`).expect(200);
    expect(page.body.data).toMatchObject({
      company: 'Brand Co',
      theme: 'glass',
      branding: { name: 'Brand Co', color: '#112233' },
    });
    await ok(owner, 'put', '', { applyBranding: false });
    const plain = await request(app).get(`/api/public/${card.username}`).expect(200);
    expect(plain.body.data.branding).toBeNull();
  });
});

describe('separation between companies', () => {
  it('never lets one company reach another', async () => {
    const ours = await openCompany('business', 'Ours');
    const theirs = await openCompany('business', 'Theirs');
    const { user, member, card } = await hire(theirs, { cardId: 'new' });
    const dept = await ok(theirs, 'post', '/departments', { name: 'Secret' });
    const { invite } = await ok(theirs, 'post', '/invites', { email: 'x@example.com', name: 'X' });
    const lead = await prisma.lead.create({
      data: { cardId: card.id, name: 'Private lead', email: 'lead@example.com' },
    });
    const mine = await hire(ours, { cardId: 'new' });

    await call(ours, 'put', `/members/${member.id}`, { name: 'Hacked' }).expect(404);
    await call(ours, 'delete', `/members/${member.id}`).expect(404);
    await call(ours, 'put', `/cards/${card.id}/assign`, { memberId: null }).expect(404);
    await call(ours, 'put', `/cards/${mine.card.id}/assign`, { memberId: member.id }).expect(404);
    await call(ours, 'post', `/cards/${card.id}/adopt`).expect(404);
    await call(ours, 'post', '/cards', { displayName: 'C', memberId: member.id }).expect(404);
    await call(ours, 'put', `/members/${mine.member.id}`, { departmentId: dept.id }).expect(404);
    await call(ours, 'delete', `/departments/${dept.id}`).expect(404);
    await call(ours, 'delete', `/invites/${invite.id}`).expect(404);
    await call(ours, 'post', `/invites/${invite.id}/resend`).expect(404);
    await call(ours, 'put', `/leads/${lead.id}`, {}).expect(404);
    await call(ours, 'delete', `/leads/${lead.id}`).expect(404);
    await call(ours, 'post', '/invites', {
      email: 'y@example.com',
      name: 'Y',
      cardId: card.id,
    }).expect(404);
    for (const person of [ours, mine.user]) {
      await request(app).get(`/api/card/${card.id}`).set(person.auth).expect(404);
      await request(app)
        .put(`/api/card/${card.id}`)
        .set(person.auth)
        .send({ bio: 'x' })
        .expect(404);
      await request(app).delete(`/api/card/${card.id}`).set(person.auth).expect(404);
      await request(app).get(`/api/leads?cardId=${card.id}`).set(person.auth).expect(404);
      await request(app).get(`/api/analytics/views?cardId=${card.id}`).set(person.auth).expect(404);
    }
    expect((await ok(ours, 'get', `/leads?cardId=${card.id}`)).leads).toHaveLength(0);
    expect(JSON.stringify(await ok(ours, 'get', '/members'))).not.toContain(user.email);
  });

  it('keeps employees out of the management pages', async () => {
    const owner = await openCompany('plus');
    const { user } = await hire(owner, { cardId: 'new' });
    const other = await hire(owner, { cardId: 'new' });
    for (const path of ['/members', '/invites', '/cards', '/analytics', '/leads', '/leads/export'])
      await call(user, 'get', path).expect(403);
    await call(user, 'put', '', { name: 'Mine now' }).expect(403);
    await call(user, 'delete', '').expect(403);
    await request(app).get(`/api/card/${other.card.id}`).set(user.auth).expect(404);
    const company = await ok(user, 'get', '');
    expect(company.plan).toBeUndefined();
  });
});

describe('administrators, departments and locations', () => {
  it('follow the plan', async () => {
    const plus = await openCompany('plus');
    const admin = { email: 'a@example.com', name: 'A', role: 'admin' };
    await call(plus, 'post', '/invites', admin).expect(403);
    await call(plus, 'post', '/departments', { name: 'Sales' }).expect(403);

    const turbo = await openCompany('turbo');
    const dept = await ok(turbo, 'post', '/departments', { name: 'Sales' });
    await call(turbo, 'post', '/departments', { name: 'Sales' }).expect(409);
    await call(turbo, 'post', '/locations', { name: 'Paris' }).expect(403);
    await call(turbo, 'post', '/invites', { ...admin, permissions: ['manage_leads'] }).expect(403);
    await call(turbo, 'post', '/invites', {
      ...admin,
      scope: 'department',
      departmentId: dept.id,
    }).expect(403);
    await ok(turbo, 'post', '/invites', admin);
  });

  it('limit an administrator to their permissions and department', async () => {
    const owner = await openCompany('business');
    const sales = await ok(owner, 'post', '/departments', { name: 'Sales' });
    const paris = await ok(owner, 'post', '/locations', { name: 'Paris', address: '1 Rue' });
    const seller = await hire(owner, { departmentId: sales.id, cardId: 'new' });
    const engineer = await hire(owner, { locationId: paris.id, cardId: 'new' });
    const admin = await hire(owner, {
      role: 'admin',
      scope: 'department',
      departmentId: sales.id,
      // The last two reach the whole company, so the department limit overrides them.
      permissions: [
        'manage_employees',
        'manage_cards',
        'manage_leads',
        'manage_branding',
        'manage_structure',
      ],
    });

    const members = await ok(admin.user, 'get', '/members');
    expect(members.map((m: { id: string }) => m.id).sort()).toEqual(
      [seller.member.id, admin.member.id].sort(),
    );
    const cards = await ok(admin.user, 'get', '/cards');
    expect(cards.map((c: { id: string }) => c.id)).toEqual([seller.card.id]);
    await call(admin.user, 'delete', `/members/${engineer.member.id}`).expect(404);
    await request(app).get(`/api/card/${engineer.card.id}`).set(admin.user.auth).expect(404);
    await request(app)
      .put(`/api/card/${seller.card.id}`)
      .set(admin.user.auth)
      .send({ bio: 'By admin' })
      .expect(200);
    await call(admin.user, 'get', '/analytics').expect(403);
    await call(admin.user, 'put', '', { name: 'X' }).expect(403);
    await call(admin.user, 'post', '/departments', { name: 'X' }).expect(403);

    // No promoting others or themselves, and new people land in their department.
    await call(admin.user, 'put', `/members/${seller.member.id}`, { role: 'admin' }).expect(403);
    await call(admin.user, 'put', `/members/${admin.member.id}`, { scope: 'company' }).expect(403);
    const { invite } = await ok(admin.user, 'post', '/invites', { email: 'n@x.com', name: 'N' });
    expect(invite.department.id).toBe(sales.id);

    // Losing the plan feature takes the administrator's powers away.
    await setUserPlan(owner.id, 'plus');
    await call(admin.user, 'get', '/members').expect(403);
    expect((await ok(admin.user, 'get', '')).me.isManager).toBe(false);
  });
});

describe('company leads and analytics', () => {
  it('collects them from every card and exports a safe file', async () => {
    const owner = await openCompany('plus');
    const { card } = await hire(owner, { cardId: 'new' });
    await prisma.card.update({ where: { id: card.id }, data: { leadFormEnabled: true } });
    await request(app)
      .post(`/api/leads/public/${card.username}`)
      .send({ name: '=HYPERLINK("x")', email: 'v@example.com', phone: '+40 700', message: 'a "b"' })
      .expect(200);
    await prisma.cardView.createMany({ data: [{ cardId: card.id }, { cardId: card.id }] });

    const list = await ok(owner, 'get', '/leads?search=hyper');
    expect(list).toMatchObject({ total: 1, unread: 1 });
    await ok(owner, 'put', `/leads/${list.leads[0].id}`, { isRead: true });
    const csv = await call(owner, 'get', '/leads/export').expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv.text).toContain('"+40 700"');

    const analytics = await ok(owner, 'get', '/analytics');
    expect(analytics.totals).toMatchObject({ views: 2, leads: 1 });
    expect(analytics.days).toHaveLength(30);
    expect(analytics.days[29].count).toBe(2);
  });
});

describe('ending things', () => {
  it('locks the workspace but keeps the data when the plan ends', async () => {
    const owner = await openCompany('plus');
    const { user, card } = await hire(owner, { cardId: 'new' });
    const extra = await ok(owner, 'post', '/cards', { displayName: 'Extra' });
    await setUserPlan(owner.id, 'free');
    expect((await ok(owner, 'get', '')).planActive).toBe(false);
    await call(owner, 'get', '/members').expect(403);
    await request(app).get(`/api/card/${card.id}`).set(user.auth).expect(404);
    expect(await publicStatus(extra.username)).toBe(404);
    await setUserPlan(owner.id, 'plus');
    expect(await ok(owner, 'get', '/members')).toHaveLength(2);
  });

  it('keeps the cards with the owner when the company is deleted', async () => {
    const owner = await openCompany('plus');
    const { user, card } = await hire(owner, { cardId: 'new' });
    await ok(owner, 'delete', '');
    const kept = await prisma.card.findUniqueOrThrow({ where: { id: card.id } });
    expect(kept).toMatchObject({ userId: owner.id, companyId: null, isPublished: false });
    expect(await ok(user, 'get', '')).toBeNull();
  });

  it('handles deleted accounts', async () => {
    const owner = await openCompany('plus');
    const { user, card } = await hire(owner, { cardId: 'new' });
    await request(app)
      .delete('/api/settings/account')
      .set(user.auth)
      .send({ password: PASSWORD })
      .expect(200);
    const freed = await prisma.card.findUniqueOrThrow({ where: { id: card.id } });
    expect(freed).toMatchObject({ memberId: null, isPublished: false });
    await request(app)
      .delete('/api/settings/account')
      .set(owner.auth)
      .send({ password: PASSWORD })
      .expect(200);
    expect(await prisma.company.count({ where: { ownerId: owner.id } })).toBe(0);
  });
});

describe('super admin', () => {
  it('manages every company', async () => {
    const admin = await createUser({ role: 'admin' });
    const owner = await openCompany('plus', 'Watched Co');
    const { user, member, card } = await hire(owner, { cardId: 'new' });
    const api = (method: Method, path: string, body?: object) =>
      request(app)[method](`/api/admin/companies${path}`).set(admin.auth).send(body);

    await request(app).get('/api/admin/companies').set(owner.auth).expect(403);
    const list = await api('get', '?search=watched').expect(200);
    expect(list.body.data.companies[0]).toMatchObject({ name: 'Watched Co', members: 2, cards: 1 });
    const { id } = list.body.data.companies[0];

    await api('put', `/${id}`, { suspended: true }).expect(200);
    expect(await publicStatus(card.username)).toBe(404);
    await call(owner, 'get', '/members').expect(403);
    await api('put', `/${id}`, { suspended: false, name: 'Renamed Co' }).expect(200);
    expect(await publicStatus(card.username)).toBe(200);

    await api('put', `/${id}/members/${member.id}`, { active: false }).expect(200);
    expect(await publicStatus(card.username)).toBe(404);
    await api('delete', `/${id}/members/${member.id}`).expect(200);
    await api('delete', `/${id}`).expect(200);
    expect(await prisma.company.count({ where: { id } })).toBe(0);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
  });
});
