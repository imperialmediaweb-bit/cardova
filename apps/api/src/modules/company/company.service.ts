import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { storeImage } from '../../utils/imageStorage';
import { isPremiumTheme } from '../card/card.service';
import { hasFeature } from '../plans/features';
import { CompanyActor, requireActor, requireManager, requireOwner } from './actor';
import type { UpdateCompanyInput } from './company.schema';
import { closeCompany, leaveInactive, releaseMember } from './members.service';

const LOGO_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** The workspace as the signed-in person sees it. Coworkers' data has its own endpoints. */
async function serializeCompany(actor: CompanyActor) {
  const { company, member } = actor;
  const manager = actor.isManager && actor.isOpen;
  const [slotsUsed, employees, cards] = manager
    ? await Promise.all([
        prisma.card.count({ where: { userId: company.ownerId } }),
        prisma.companyMember.count({ where: actor.memberWhere }),
        prisma.card.count({ where: actor.cardWhere }),
      ])
    : [0, 0, 0];

  return {
    id: company.id,
    name: company.name,
    website: company.website,
    logoUrl: company.logoUrl,
    primaryColor: company.primaryColor,
    cardTheme: company.cardTheme,
    applyBranding: company.applyBranding,
    suspended: company.suspended,
    /** False when the owner's plan no longer includes a company workspace. */
    planActive: actor.has('teams'),
    ownerName: company.owner.name,
    features: {
      multiAdmin: actor.has('multi_admin'),
      departments: actor.has('departments'),
      locations: actor.has('locations'),
      advancedPermissions: actor.has('advanced_permissions'),
      premiumThemes: actor.has('premium_themes'),
    },
    me: {
      memberId: member.id,
      role: member.role,
      isManager: manager,
      permissions: member.permissions,
      scope: member.scope,
    },
    ...(manager && {
      plan: { name: company.owner.plan.name, cardLimit: company.owner.plan.cardLimit, slotsUsed },
      counts: { employees, cards },
    }),
  };
}

export class CompanyService {
  static async create(userId: string, name: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { plan: true },
    });
    if (!user) throw new AppError('User not found', 404);
    if (!hasFeature(user.plan, 'teams')) {
      throw new AppError('Your plan does not include a company workspace', 403);
    }

    await prisma.$transaction(async (tx) => {
      await leaveInactive(tx, userId);
      await tx.company.create({
        data: {
          name,
          ownerId: userId,
          members: { create: { userId, name: user.name, role: 'owner', permissions: [] } },
        },
      });
    });
    return CompanyService.get(userId);
  }

  static async get(userId: string) {
    const member = await prisma.companyMember.findUnique({ where: { userId } });
    return member?.active ? serializeCompany(await requireActor(userId)) : null;
  }

  static async update(userId: string, data: UpdateCompanyInput) {
    const actor = await requireManager(userId, 'manage_branding');
    if (data.cardTheme && isPremiumTheme(data.cardTheme) && !actor.has('premium_themes')) {
      throw new AppError('Your plan does not include this theme', 403);
    }
    await prisma.company.update({ where: { id: actor.companyId }, data });
    return CompanyService.get(userId);
  }

  static async uploadLogo(userId: string, file: Express.Multer.File) {
    const actor = await requireManager(userId, 'manage_branding');
    const extension = LOGO_EXTENSIONS[file.mimetype];
    if (!extension) throw new AppError('Upload a PNG, JPG or WebP image', 400);

    // A new name each time, so browsers never show the previous logo from their cache.
    const filename = `${actor.companyId}-${Date.now()}`;
    const logoUrl = await storeImage(
      { ...file, originalname: `logo.${extension}` },
      {
        folder: 'logos',
        filename,
        cloudinary: {
          transformation: [{ width: 600, height: 300, crop: 'limit' }],
          public_id: `logo-${filename}`,
        },
        failureMessage: 'Failed to save the logo',
      },
    );
    await prisma.company.update({ where: { id: actor.companyId }, data: { logoUrl } });
    return { logoUrl };
  }

  static async removeLogo(userId: string) {
    const actor = await requireManager(userId, 'manage_branding');
    await prisma.company.update({ where: { id: actor.companyId }, data: { logoUrl: null } });
    return { logoUrl: null };
  }

  /** Owners can always close their company, even when suspended or after a plan change. */
  static async delete(userId: string) {
    const actor = await requireOwner(userId);
    await prisma.$transaction((tx) => closeCompany(tx, actor.companyId));
    return { message: 'Company deleted' };
  }

  static async leave(userId: string) {
    const member = await prisma.companyMember.findUnique({ where: { userId } });
    if (!member) throw new AppError('You are not part of a company', 400);
    if (member.role === 'owner') {
      throw new AppError('Owners cannot leave their company. Delete the company instead.', 400);
    }
    await prisma.$transaction((tx) => releaseMember(tx, member.id));
    return { message: 'You left the company' };
  }
}
