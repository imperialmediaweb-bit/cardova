import { Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import {
  assignCardSchema,
  createCompanyCardSchema,
  createCompanySchema,
  inviteSchema,
  joinSchema,
  leadFilterSchema,
  structureSchema,
  updateCompanySchema,
  updateMemberSchema,
} from './company.schema';
import { CompanyService } from './company.service';
import { CompanyAnalyticsService } from './companyAnalytics.service';
import { CompanyCardsService } from './companyCards.service';
import { CompanyLeadsService } from './companyLeads.service';
import { InvitesService } from './invites.service';
import { MembersService } from './members.service';
import { StructureService } from './structure.service';

/** Answers with what the handler returns; validation and errors go to the error middleware. */
const reply =
  (handler: (req: Request, userId: string) => Promise<unknown>, status = 200) =>
  async (req: Request, res: Response) => {
    const data = await handler(req, req.user?.userId ?? '');
    res.status(status).json({ success: true, data });
  };

export const CompanyController = {
  get: reply((_req, userId) => CompanyService.get(userId)),
  create: reply(
    (req, userId) => CompanyService.create(userId, createCompanySchema.parse(req.body).name),
    201,
  ),
  update: reply((req, userId) =>
    CompanyService.update(userId, updateCompanySchema.parse(req.body)),
  ),
  remove: reply((_req, userId) => CompanyService.delete(userId)),
  leave: reply((_req, userId) => CompanyService.leave(userId)),
  uploadLogo: reply((req, userId) => {
    if (!req.file) throw new AppError('No file uploaded', 400);
    return CompanyService.uploadLogo(userId, req.file);
  }),
  removeLogo: reply((_req, userId) => CompanyService.removeLogo(userId)),

  listMembers: reply((_req, userId) => MembersService.list(userId)),
  updateMember: reply((req, userId) =>
    MembersService.update(userId, req.params.memberId, updateMemberSchema.parse(req.body)),
  ),
  removeMember: reply((req, userId) => MembersService.remove(userId, req.params.memberId)),

  listInvites: reply((_req, userId) => InvitesService.list(userId)),
  createInvite: reply(
    (req, userId) => InvitesService.create(userId, inviteSchema.parse(req.body)),
    201,
  ),
  resendInvite: reply((req, userId) => InvitesService.resend(userId, req.params.inviteId)),
  cancelInvite: reply((req, userId) => InvitesService.cancel(userId, req.params.inviteId)),

  listMyInvites: reply((req) => InvitesService.listMine(req.user!.email)),
  acceptMyInvite: reply((req, userId) =>
    InvitesService.acceptMine(userId, req.user!.email, req.params.inviteId),
  ),
  declineMyInvite: reply((req) => InvitesService.declineMine(req.user!.email, req.params.inviteId)),

  previewJoin: reply((req) => InvitesService.preview(req.params.token)),
  declineJoin: reply((req) => InvitesService.declineByToken(req.params.token)),
  registerAndJoin: reply(
    (req) => InvitesService.register(req.params.token, joinSchema.parse(req.body)),
    201,
  ),
  join: reply((req, userId) =>
    InvitesService.acceptByToken(req.params.token, userId, req.user!.email),
  ),

  listCards: reply((_req, userId) => CompanyCardsService.list(userId)),
  createCard: reply((req, userId) => {
    const { displayName, memberId } = createCompanyCardSchema.parse(req.body);
    return CompanyCardsService.create(userId, displayName, memberId);
  }, 201),
  assignCard: reply((req, userId) => {
    const { memberId, reset } = assignCardSchema.parse(req.body);
    return CompanyCardsService.assign(userId, req.params.cardId, memberId, reset);
  }),
  adoptCard: reply((req, userId) => CompanyCardsService.adopt(userId, req.params.cardId)),

  getStructure: reply((_req, userId) => StructureService.list(userId)),
  createDepartment: reply(
    (req, userId) =>
      StructureService.createDepartment(userId, structureSchema.parse(req.body).name),
    201,
  ),
  renameDepartment: reply((req, userId) =>
    StructureService.renameDepartment(userId, req.params.id, structureSchema.parse(req.body).name),
  ),
  deleteDepartment: reply((req, userId) =>
    StructureService.deleteDepartment(userId, req.params.id),
  ),
  createLocation: reply((req, userId) => {
    const { name, address } = structureSchema.parse(req.body);
    return StructureService.createLocation(userId, name, address);
  }, 201),
  updateLocation: reply((req, userId) => {
    const { name, address } = structureSchema.parse(req.body);
    return StructureService.updateLocation(userId, req.params.id, name, address);
  }),
  deleteLocation: reply((req, userId) => StructureService.deleteLocation(userId, req.params.id)),

  getAnalytics: reply((_req, userId) => CompanyAnalyticsService.get(userId)),
  listLeads: reply((req, userId) =>
    CompanyLeadsService.list(userId, leadFilterSchema.parse(req.query)),
  ),
  setLeadRead: reply((req, userId) =>
    CompanyLeadsService.setRead(userId, req.params.leadId, req.body?.isRead !== false),
  ),
  deleteLead: reply((req, userId) => CompanyLeadsService.remove(userId, req.params.leadId)),

  async exportLeads(req: Request, res: Response) {
    const csv = await CompanyLeadsService.exportCsv(
      req.user!.userId,
      leadFilterSchema.parse(req.query),
    );
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="company-leads.csv"');
    res.send(csv);
  },
};
