import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { isDemoEmail } from '../../utils/demoAccounts';
import { emailConfigured, sendCompanyInviteEmail, sendVerificationEmail } from '../../utils/email';
import { hashToken } from '../../utils/tokenHash';
import { createCardInPlan, withUserCardLock } from '../card/cardSlots';
import { CompanyActor, requireManager } from './actor';
import type { InviteInput } from './company.schema';
import { BLANK_CARD } from './companyCards.service';
import { leaveInactive, resolvePlacement } from './members.service';

const VALID_DAYS = 14;
const SALT_ROUNDS = 12;

const newToken = () => crypto.randomBytes(32).toString('hex');
const expiry = () => new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);
const joinLink = (token: string) => `${env.CLIENT_URL}/join/${token}`;
const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const inviteSelect = {
  id: true,
  email: true,
  name: true,
  jobTitle: true,
  role: true,
  expiresAt: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  card: { select: { id: true, displayName: true, username: true } },
} satisfies Prisma.CompanyInviteSelect;

type InviteWithCompany = Prisma.CompanyInviteGetPayload<{ include: { company: true } }>;

/** Creates fresh links for an invitation and emails one of them. Old links stop working. */
async function sendLinks(actor: CompanyActor, inviteId: string) {
  const linkToken = newToken();
  const emailToken = newToken();
  const invite = await prisma.companyInvite.update({
    where: { id: inviteId },
    data: {
      linkTokenHash: hashToken(linkToken),
      emailTokenHash: hashToken(emailToken),
      expiresAt: expiry(),
    },
    select: inviteSelect,
  });

  // Anyone can log in to a demo account, so those never send email to outsiders.
  let emailed = emailConfigured && !isDemoEmail(actor.company.owner.email);
  if (emailed) {
    try {
      await sendCompanyInviteEmail(invite.email, {
        companyName: actor.company.name,
        inviterName: actor.member.name,
        link: joinLink(emailToken),
      });
    } catch (err) {
      console.error('Company invitation email failed:', (err as Error).message);
      emailed = false;
    }
  }
  return { invite, link: joinLink(linkToken), emailed };
}

/** Finds a live invitation from either of its links. */
async function findByToken(token: string) {
  const hash = hashToken(token);
  const invite = await prisma.companyInvite.findFirst({
    where: { OR: [{ linkTokenHash: hash }, { emailTokenHash: hash }] },
    include: { company: true },
  });
  if (!invite || invite.expiresAt < new Date() || invite.company.suspended) {
    throw new AppError('This invitation is no longer valid. Ask for a new one.', 404);
  }
  return { invite, provesEmail: invite.emailTokenHash === hash };
}

/** Turns an invitation into a membership and hands over its card. */
async function join(tx: Prisma.TransactionClient, invite: InviteWithCompany, userId: string) {
  await leaveInactive(tx, userId);
  // Deleting first makes a second click on the same invitation fail cleanly.
  const { count } = await tx.companyInvite.deleteMany({ where: { id: invite.id } });
  if (count === 0) throw new AppError('Invitation not found', 404);

  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const member = await tx.companyMember.create({
    data: {
      companyId: invite.companyId,
      userId,
      name: invite.name || user.name,
      jobTitle: invite.jobTitle,
      role: invite.role,
      permissions: invite.permissions,
      scope: invite.scope,
      departmentId: invite.departmentId,
      locationId: invite.locationId,
    },
  });
  if (invite.cardId) {
    await tx.card.updateMany({
      where: { id: invite.cardId, companyId: invite.companyId, memberId: null },
      data: { memberId: member.id, isPublished: true },
    });
  }
  return { message: `You joined ${invite.company.name}` };
}

export class InvitesService {
  // ----- For the company -----

  static async list(userId: string) {
    const actor = await requireManager(userId, 'manage_employees');
    return prisma.companyInvite.findMany({
      where: actor.inviteWhere,
      orderBy: { createdAt: 'desc' },
      select: inviteSelect,
    });
  }

  /** The answer never says whether the address already has a Cardova account. */
  static async create(userId: string, input: InviteInput) {
    const actor = await requireManager(userId, 'manage_employees');
    const { companyId } = actor;
    const { email, name, jobTitle = '', cardId, resetCard } = input;

    const existing = await prisma.companyMember.findFirst({
      where: { companyId, user: { email: { equals: email, mode: 'insensitive' } } },
    });
    if (existing) throw new AppError('This person is already in your company', 409);
    if (await prisma.companyInvite.findUnique({ where: { companyId_email: { companyId, email } } }))
      throw new AppError('This person already has an invitation', 409);

    const placement = await resolvePlacement(actor, input);
    if (cardId && !actor.canManage('manage_cards')) {
      throw new AppError('You do not have permission to assign cards', 403);
    }

    const data = { companyId, email, name, jobTitle, ...placement, expiresAt: expiry() };
    let invite: { id: string };
    if (cardId === 'new') {
      const { ownerId } = actor.company;
      invite = await withUserCardLock(ownerId, async (tx) => {
        const card = await createCardInPlan(tx, ownerId, name, {
          companyId,
          title: jobTitle,
          company: actor.company.name,
          // Goes online when the invitation is accepted.
          isPublished: false,
        });
        return tx.companyInvite.create({ data: { ...data, cardId: card.id } });
      });
    } else {
      if (cardId) {
        const card = await prisma.card.findFirst({
          where: { AND: [actor.cardWhere, { id: cardId, memberId: null }] },
        });
        if (!card) throw new AppError('Card not found or already assigned', 404);
        await prisma.companyInvite.updateMany({ where: { cardId }, data: { cardId: null } });
        if (resetCard) {
          await prisma.card.update({
            where: { id: cardId },
            data: { ...BLANK_CARD, displayName: name, title: jobTitle },
          });
        }
      }
      invite = await prisma.companyInvite.create({ data: { ...data, cardId: cardId ?? null } });
    }
    return sendLinks(actor, invite.id);
  }

  private static async editable(actor: CompanyActor, inviteId: string) {
    const invite = await prisma.companyInvite.findFirst({
      where: { AND: [actor.inviteWhere, { id: inviteId }] },
    });
    if (!invite) throw new AppError('Invitation not found', 404);
    if (invite.role === 'admin' && !actor.isOwner) {
      throw new AppError('Only the owner can manage administrators', 403);
    }
    return invite;
  }

  static async resend(userId: string, inviteId: string) {
    const actor = await requireManager(userId, 'manage_employees');
    const invite = await InvitesService.editable(actor, inviteId);
    return sendLinks(actor, invite.id);
  }

  static async cancel(userId: string, inviteId: string) {
    const actor = await requireManager(userId, 'manage_employees');
    const invite = await InvitesService.editable(actor, inviteId);
    await prisma.companyInvite.delete({ where: { id: invite.id } });
    return { message: 'Invitation canceled' };
  }

  // ----- For the invited person -----

  private static mine(email: string): Prisma.CompanyInviteWhereInput {
    return {
      email: { equals: email, mode: 'insensitive' },
      expiresAt: { gt: new Date() },
      company: { suspended: false },
    };
  }

  static async listMine(email: string) {
    const invites = await prisma.companyInvite.findMany({
      where: InvitesService.mine(email),
      orderBy: { createdAt: 'desc' },
      include: { company: { select: { name: true, owner: { select: { name: true } } } } },
    });
    return invites.map(({ id, company, createdAt }) => ({
      id,
      companyName: company.name,
      ownerName: company.owner.name,
      createdAt,
    }));
  }

  static async acceptMine(userId: string, email: string, inviteId: string) {
    const invite = await prisma.companyInvite.findFirst({
      where: { ...InvitesService.mine(email), id: inviteId },
      include: { company: true },
    });
    if (!invite) throw new AppError('Invitation not found', 404);
    return prisma.$transaction((tx) => join(tx, invite, userId));
  }

  static async declineMine(email: string, inviteId: string) {
    const { count } = await prisma.companyInvite.deleteMany({
      where: { ...InvitesService.mine(email), id: inviteId },
    });
    if (count === 0) throw new AppError('Invitation not found', 404);
    return { message: 'Invitation declined' };
  }

  // ----- From a join link -----

  static async preview(token: string) {
    const { invite } = await findByToken(token);
    const { company } = invite;
    return {
      companyName: company.name,
      logoUrl: company.logoUrl,
      email: invite.email,
      name: invite.name,
      jobTitle: invite.jobTitle,
    };
  }

  static async acceptByToken(token: string, userId: string, email: string) {
    const { invite } = await findByToken(token);
    if (!sameEmail(invite.email, email)) {
      throw new AppError(`This invitation is for ${invite.email}. Log in with that account.`, 403);
    }
    return prisma.$transaction((tx) => join(tx, invite, userId));
  }

  /** Either link was sent only to the invited person, so holding one is enough to say no. */
  static async declineByToken(token: string) {
    const { invite } = await findByToken(token);
    await prisma.companyInvite.deleteMany({ where: { id: invite.id } });
    return { message: 'Invitation declined' };
  }

  /**
   * Creates the invited person's account. The emailed link proves the address is theirs,
   * so they join right away. The copied link does not: they confirm their email first and
   * then find the invitation in their account. Without an email provider there is no way
   * to confirm it, so the invitation itself is trusted.
   */
  static async register(token: string, data: { name: string; password: string }) {
    const { invite, provesEmail } = await findByToken(token);
    const existing = await prisma.user.findFirst({
      where: { email: { equals: invite.email, mode: 'insensitive' } },
    });
    if (existing) throw new AppError('You already have an account. Log in to join.', 409);

    const trusted = provesEmail || !emailConfigured;
    const verifyToken = newToken();
    const password = await bcrypt.hash(data.password, SALT_ROUNDS);
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invite.email,
          name: data.name,
          password,
          emailVerified: trusted,
          ...(!trusted && {
            verifyToken: hashToken(verifyToken),
            verifyTokenExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
          }),
        },
      });
      if (trusted) await join(tx, invite, user.id);
    });
    if (!trusted) {
      // The account exists now. A new link can be requested from the verification page.
      await sendVerificationEmail(invite.email, verifyToken).catch((err) =>
        console.error('The verify email could not be sent:', err.message),
      );
    }
    return { email: invite.email, verified: trusted };
  }
}
