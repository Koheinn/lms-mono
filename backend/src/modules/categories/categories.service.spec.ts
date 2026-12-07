import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  const admin = { id: 'admin-1', role: UserRole.ADMIN };
  const now = new Date('2026-01-01T00:00:00.000Z');

  const prisma = {
    courseCategory: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    course: { count: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { record: jest.fn(), recordInTx: jest.fn() };
  const service = new CategoriesService(prisma as never, audit as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prisma) => Promise<unknown>)(prisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  const category = {
    id: 'cat-1',
    name: 'Web',
    slug: 'web',
    description: null,
    imageUrl: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  it('rejects a duplicate category name', async () => {
    prisma.courseCategory.findFirst.mockResolvedValue({ id: 'other' });

    await expect(
      service.create(admin as never, { name: 'Web' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CATEGORY_NAME_TAKEN' }),
    });
    expect(prisma.courseCategory.create).not.toHaveBeenCalled();
  });

  it('hard-deletes a category with no courses and writes an audit row', async () => {
    prisma.courseCategory.findUnique.mockResolvedValue(category);
    prisma.course.count.mockResolvedValue(0);

    const result = await service.remove(admin as never, 'cat-1');

    expect(result).toEqual({ id: 'cat-1', outcome: 'deleted', category: null });
    expect(prisma.courseCategory.delete).toHaveBeenCalledWith({ where: { id: 'cat-1' } });
    expect(prisma.courseCategory.update).not.toHaveBeenCalled();
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ action: 'category.delete', entityId: 'cat-1' }),
    );
  });

  it('deactivates a category that still has courses', async () => {
    prisma.courseCategory.findUnique.mockResolvedValue(category);
    prisma.course.count.mockResolvedValue(2);
    prisma.courseCategory.update.mockResolvedValue({ ...category, isActive: false });

    const result = await service.remove(admin as never, 'cat-1');

    expect(result.outcome).toBe('deactivated');
    expect(result.category?.isActive).toBe(false);
    expect(prisma.courseCategory.delete).not.toHaveBeenCalled();
    expect(prisma.courseCategory.update).toHaveBeenCalledWith({
      where: { id: 'cat-1' },
      data: { isActive: false },
    });
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ action: 'category.deactivate' }),
    );
  });

  it('rejects non-admins', async () => {
    await expect(
      service.remove({ id: 'student-1', role: UserRole.STUDENT } as never, 'cat-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('surfaces name conflicts from the database', async () => {
    prisma.courseCategory.findFirst.mockResolvedValue(null);
    prisma.courseCategory.findUnique.mockResolvedValue(null);
    prisma.courseCategory.create.mockRejectedValue({ code: 'P2002', meta: { target: ['name'] } });

    await expect(
      service.create(admin as never, { name: 'Web' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
