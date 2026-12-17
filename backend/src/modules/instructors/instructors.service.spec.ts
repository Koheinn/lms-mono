import { CourseStatus, UserAccountStatus, UserRole } from '@prisma/client';
import { InstructorsService } from './instructors.service';

describe('InstructorsService', () => {
  const prisma = {
    user: { findMany: jest.fn() },
  };
  const service = new InstructorsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists only featured active instructors and counts published courses', async () => {
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'instructor-1',
        name: 'Ada',
        headline: 'TypeScript',
        bio: 'Teaches types.',
        avatarUrl: null,
        featuredOrder: 1,
        _count: { coursesTaught: 2 },
      },
    ]);

    const result = await service.listFeatured();

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          role: UserRole.INSTRUCTOR,
          isFeatured: true,
          status: UserAccountStatus.ACTIVE,
        },
        orderBy: [
          { featuredOrder: { sort: 'asc', nulls: 'last' } },
          { name: 'asc' },
        ],
      }),
    );
    const where = prisma.user.findMany.mock.calls[0]?.[0]?.select?._count?.select?.coursesTaught
      ?.where as { status?: string };
    expect(where.status).toBe(CourseStatus.PUBLISHED);
    expect(result).toEqual([
      {
        id: 'instructor-1',
        name: 'Ada',
        headline: 'TypeScript',
        bio: 'Teaches types.',
        avatarUrl: null,
        featuredOrder: 1,
        courseCount: 2,
      },
    ]);
  });
});
