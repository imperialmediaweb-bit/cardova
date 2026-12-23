import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { hasFeature } from '../plans/features';

export class TeamService {
  static async createTeam(userId: string, name: string) {
    const existingTeam = await prisma.team.findUnique({ where: { ownerId: userId } });
    if (existingTeam) throw new AppError('You already own a team', 409);

    const user = await prisma.user.findUnique({ where: { id: userId }, include: { plan: true } });
    if (!user || !hasFeature(user.plan, 'teams')) {
      throw new AppError('Your plan does not include teams', 403);
    }

    const team = await prisma.team.create({
      data: { name, ownerId: userId },
    });
    await prisma.user.update({ where: { id: userId }, data: { teamId: team.id } });
    return team;
  }

  static async getTeam(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { ownedTeam: true },
    });
    if (!user) throw new AppError('User not found', 404);

    const team =
      user.ownedTeam ||
      (user.teamId
        ? await prisma.team.findUnique({
            where: { id: user.teamId },
            include: {
              members: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  cards: { select: { username: true } },
                },
              },
              owner: { select: { id: true, name: true, email: true } },
            },
          })
        : null);
    if (!team) return null;

    const teamWithMembers = await prisma.team.findUnique({
      where: { id: team.id },
      include: {
        members: {
          select: { id: true, name: true, email: true, cards: { select: { username: true } } },
        },
        owner: { select: { id: true, name: true, email: true } },
        ...(team.ownerId === userId && {
          invites: { select: { id: true, createdAt: true, user: { select: { email: true } } } },
        }),
      },
    });
    return teamWithMembers;
  }

  /**
   * Creates a pending invitation. The response is the same whether or not the
   * email belongs to an account, so the endpoint cannot be used to probe emails.
   */
  static async inviteMember(ownerId: string, email: string) {
    const team = await prisma.team.findUnique({
      where: { ownerId },
      include: { _count: { select: { members: true, invites: true } } },
    });
    if (!team) throw new AppError('Team not found', 404);
    if (team._count.members + team._count.invites >= team.maxCards) {
      throw new AppError(
        `Team limit reached (${team.maxCards} members including pending invites)`,
        400,
      );
    }

    const genericResponse = {
      message: `If ${email} has a Cardova account, they will see your invitation.`,
    };

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.teamId || user.id === ownerId) return genericResponse;

    await prisma.teamInvite.upsert({
      where: { teamId_userId: { teamId: team.id, userId: user.id } },
      update: {},
      create: { teamId: team.id, userId: user.id },
    });
    return genericResponse;
  }

  /** Invitations waiting for the current user's answer. */
  static async listInvites(userId: string) {
    const invites = await prisma.teamInvite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { team: { select: { id: true, name: true, owner: { select: { name: true } } } } },
    });
    return invites.map((invite) => ({
      id: invite.id,
      teamId: invite.team.id,
      teamName: invite.team.name,
      ownerName: invite.team.owner.name,
      createdAt: invite.createdAt.toISOString(),
    }));
  }

  static async acceptInvite(userId: string, inviteId: string) {
    return prisma.$transaction(async (tx) => {
      const invite = await tx.teamInvite.findFirst({
        where: { id: inviteId, userId },
        include: { team: { include: { _count: { select: { members: true } } } } },
      });
      if (!invite) throw new AppError('Invitation not found', 404);

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new AppError('User not found', 404);
      if (user.teamId)
        throw new AppError('Leave your current team before joining another one', 409);
      if (invite.team._count.members >= invite.team.maxCards) {
        throw new AppError('This team is full', 400);
      }

      await tx.user.update({ where: { id: userId }, data: { teamId: invite.teamId } });
      await tx.teamInvite.deleteMany({ where: { userId } });
      return { message: `You joined ${invite.team.name}` };
    });
  }

  static async declineInvite(userId: string, inviteId: string) {
    const { count } = await prisma.teamInvite.deleteMany({ where: { id: inviteId, userId } });
    if (count === 0) throw new AppError('Invitation not found', 404);
    return { message: 'Invitation declined' };
  }

  /** Lets a member leave on their own; owners delete the team instead. */
  static async leaveTeam(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { ownedTeam: true },
    });
    if (!user) throw new AppError('User not found', 404);
    if (user.ownedTeam)
      throw new AppError('Owners cannot leave their own team. Delete the team instead.', 400);
    if (!user.teamId) throw new AppError('You are not in a team', 400);

    await prisma.user.update({ where: { id: userId }, data: { teamId: null } });
    return { message: 'You left the team' };
  }

  static async removeMember(ownerId: string, memberId: string) {
    const team = await prisma.team.findUnique({ where: { ownerId } });
    if (!team) throw new AppError('Team not found', 404);
    if (memberId === ownerId) throw new AppError('Cannot remove yourself', 400);

    // Verify the member actually belongs to THIS team
    const member = await prisma.user.findFirst({ where: { id: memberId, teamId: team.id } });
    if (!member) throw new AppError('Member not found in your team', 404);

    await prisma.user.update({ where: { id: memberId }, data: { teamId: null } });
    return { message: 'Member removed' };
  }

  static async updateTeam(ownerId: string, data: { name?: string }) {
    const team = await prisma.team.findUnique({ where: { ownerId } });
    if (!team) throw new AppError('Team not found', 404);
    return prisma.team.update({ where: { id: team.id }, data });
  }

  static async deleteTeam(ownerId: string) {
    const team = await prisma.team.findUnique({ where: { ownerId } });
    if (!team) throw new AppError('Team not found', 404);
    await prisma.user.updateMany({ where: { teamId: team.id }, data: { teamId: null } });
    await prisma.team.delete({ where: { id: team.id } });
    return { message: 'Team deleted' };
  }
}
