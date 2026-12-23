import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { requireManager } from './actor';

const withCount = { _count: { select: { members: true } } };

/** Turns the "name already used" database error into a clear answer. */
async function uniqueName<T>(run: Promise<T>): Promise<T> {
  try {
    return await run;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError('This name is already used', 409);
    }
    throw err;
  }
}

/** Departments and business locations. */
export class StructureService {
  static async list(userId: string) {
    const { companyId } = await requireManager(userId);
    const query = { where: { companyId }, orderBy: { name: 'asc' as const }, include: withCount };
    const [departments, locations] = await Promise.all([
      prisma.department.findMany(query),
      prisma.location.findMany(query),
    ]);
    return {
      departments: departments.map(({ id, name, _count }) => ({
        id,
        name,
        members: _count.members,
      })),
      locations: locations.map(({ id, name, address, _count }) => ({
        id,
        name,
        address,
        members: _count.members,
      })),
    };
  }

  static async createDepartment(userId: string, name: string) {
    const { companyId } = await requireManager(userId, 'manage_structure', 'departments');
    return uniqueName(prisma.department.create({ data: { companyId, name } }));
  }

  static async renameDepartment(userId: string, id: string, name: string) {
    const { companyId } = await requireManager(userId, 'manage_structure', 'departments');
    const { count } = await uniqueName(
      prisma.department.updateMany({ where: { id, companyId }, data: { name } }),
    );
    if (count === 0) throw new AppError('Department not found', 404);
    return { id, name };
  }

  static async deleteDepartment(userId: string, id: string) {
    const { companyId } = await requireManager(userId, 'manage_structure', 'departments');
    const { count } = await prisma.department.deleteMany({ where: { id, companyId } });
    if (count === 0) throw new AppError('Department not found', 404);
    return { message: 'Department deleted' };
  }

  static async createLocation(userId: string, name: string, address = '') {
    const { companyId } = await requireManager(userId, 'manage_structure', 'locations');
    return uniqueName(prisma.location.create({ data: { companyId, name, address } }));
  }

  static async updateLocation(userId: string, id: string, name: string, address?: string) {
    const { companyId } = await requireManager(userId, 'manage_structure', 'locations');
    const { count } = await uniqueName(
      prisma.location.updateMany({ where: { id, companyId }, data: { name, address } }),
    );
    if (count === 0) throw new AppError('Location not found', 404);
    return { id, name, address };
  }

  static async deleteLocation(userId: string, id: string) {
    const { companyId } = await requireManager(userId, 'manage_structure', 'locations');
    const { count } = await prisma.location.deleteMany({ where: { id, companyId } });
    if (count === 0) throw new AppError('Location not found', 404);
    return { message: 'Location deleted' };
  }
}
