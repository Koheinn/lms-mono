import { ConflictException, ForbiddenException } from '@nestjs/common';
import { CourseStatus, UserRole } from '@prisma/client';
import { CoursesService } from './courses.service';

describe('CoursesService', () => {
  const instructor = { id: 'instructor-1', role: UserRole.INSTRUCTOR, status: 'ACTIVE' };
  const other = { id: 'instructor-2', role: UserRole.INSTRUCTOR, status: 'ACTIVE' };
  const admin = { id: 'admin-1', role: UserRole.ADMIN, status: 'ACTIVE' };
  const now = new Date('2026-01-01T00:00:00.000Z');

  const prisma = {
    course: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    courseCategory: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { record: jest.fn(), recordInTx: jest.fn() };
  const config = { get: jest.fn().mockReturnValue(undefined) };
  const service = new CoursesService(prisma as never, audit as never, config as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prisma) => Promise<unknown>)(prisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  function sampleCourse(overrides: Record<string, unknown> = {}) {
    return {
      id: 'course-1',
      instructorId: instructor.id,
      categoryId: 'cat-1',
      title: 'Intro to TypeScript',
      slug: 'intro-to-typescript',
      shortDescription: 'Short description',
      description: 'Long enough course description.',
      thumbnailUrl: null,
      price: 0,
      difficulty: 'BEGINNER',
      language: 'en',
      status: CourseStatus.DRAFT,
      rejectionReason: null,
      reviewedById: null,
      reviewedAt: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
      category: { id: 'cat-1', name: 'Web', slug: 'web', isActive: true },
      instructor: { id: instructor.id, name: 'Ada' },
      sections: [],
      _count: { sections: 0, enrollments: 0 },
      ...overrides,
    };
  }

  it('lists only published courses on the public catalog', async () => {
    prisma.course.count.mockResolvedValue(0);
    prisma.course.findMany.mockResolvedValue([]);

    await service.listPublished({});

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: CourseStatus.PUBLISHED }),
      }),
    );
  });

  it('creates a draft owned by the authenticated instructor with price 0', async () => {
    prisma.courseCategory.findUnique.mockResolvedValue({ id: 'cat-1', isActive: true });
    prisma.course.findUnique.mockResolvedValue(null);
    prisma.course.create.mockResolvedValue(sampleCourse());

    const result = await service.create(instructor as never, {
      title: 'Intro to TypeScript',
      shortDescription: 'Short description',
      description: 'Long enough course description.',
      categoryId: 'cat-1',
    });

    expect(result.price).toBe('0.00');
    expect(result.instructorId).toBe(instructor.id);
    expect(prisma.course.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          instructorId: instructor.id,
          price: 0,
          status: CourseStatus.DRAFT,
          categoryId: 'cat-1',
        }),
      }),
    );
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ action: 'course.create' }),
    );
  });

  it('refuses to edit another instructor course', async () => {
    prisma.course.findUnique.mockResolvedValue(
      sampleCourse({ instructorId: instructor.id, status: CourseStatus.DRAFT }),
    );

    await expect(
      service.update(other as never, 'course-1', { title: 'Renamed course title' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_FORBIDDEN' }),
    });
    expect(prisma.course.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to edit a published course', async () => {
    prisma.course.findUnique.mockResolvedValue(
      sampleCourse({ status: CourseStatus.PUBLISHED }),
    );

    await expect(
      service.update(instructor as never, 'course-1', { title: 'Renamed course title' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_NOT_EDITABLE' }),
    });
    expect(prisma.course.updateMany).not.toHaveBeenCalled();
  });

  it('submits only draft or rejected courses', async () => {
    prisma.course.findUnique.mockResolvedValue(sampleCourse({ status: CourseStatus.PUBLISHED }));
    prisma.courseCategory.findUnique.mockResolvedValue({ id: 'cat-1', isActive: true });

    await expect(service.submit(instructor as never, 'course-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('forbids an admin from approving their own course', async () => {
    prisma.course.findUnique.mockResolvedValue(
      sampleCourse({ instructorId: admin.id, status: CourseStatus.PENDING_REVIEW }),
    );

    await expect(service.approve(admin as never, 'course-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SELF_REVIEW_FORBIDDEN' }),
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('claims a pending course with updateMany on approve', async () => {
    prisma.course.findUnique.mockResolvedValue(
      sampleCourse({ status: CourseStatus.PENDING_REVIEW }),
    );
    prisma.courseCategory.findUnique.mockResolvedValue({ id: 'cat-1', isActive: true });
    prisma.course.updateMany.mockResolvedValue({ count: 1 });
    prisma.course.findUniqueOrThrow.mockResolvedValue(
      sampleCourse({ status: CourseStatus.PUBLISHED, publishedAt: now }),
    );

    const result = await service.approve(admin as never, 'course-1');

    expect(result.status).toBe(CourseStatus.PUBLISHED);
    expect(prisma.course.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'course-1', status: CourseStatus.PENDING_REVIEW },
        data: expect.objectContaining({
          status: CourseStatus.PUBLISHED,
          reviewedById: admin.id,
        }),
      }),
    );
    const approveData = prisma.course.updateMany.mock.calls[0]?.[0]?.data as {
      price?: number;
    };
    expect(approveData.price).toBeUndefined();
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ action: 'course.approve' }),
    );
  });

  it('does not reject a course that is not pending review', async () => {
    prisma.course.findUnique.mockResolvedValue(sampleCourse({ status: CourseStatus.DRAFT }));

    await expect(
      service.reject(admin as never, 'course-1', {
        rejectionReason: 'Needs a clearer outline',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_NOT_PENDING' }),
    });
    expect(prisma.course.updateMany).not.toHaveBeenCalled();
  });

  it('conflicts when the approve claim loses the race', async () => {
    prisma.course.findUnique.mockResolvedValue(
      sampleCourse({ status: CourseStatus.PENDING_REVIEW }),
    );
    prisma.courseCategory.findUnique.mockResolvedValue({ id: 'cat-1', isActive: true });
    prisma.course.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.approve(admin as never, 'course-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_ALREADY_REVIEWED' }),
    });
  });

  it('rejects instructors calling admin review', async () => {
    await expect(service.approve(instructor as never, 'course-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
