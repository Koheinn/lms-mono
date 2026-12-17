import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  InstructorApplicationStatus,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';
import { InstructorApplicationsService } from './instructor-applications.service';

describe('InstructorApplicationsService', () => {
  const student = {
    id: 'student-1',
    role: UserRole.STUDENT,
    status: UserAccountStatus.ACTIVE,
    emailVerifiedAt: new Date(),
  };

  const admin = {
    id: 'admin-1',
    role: UserRole.ADMIN,
    status: UserAccountStatus.ACTIVE,
  };

  const instructor = {
    id: 'instructor-1',
    role: UserRole.INSTRUCTOR,
    status: UserAccountStatus.ACTIVE,
  };

  const applicationInput = {
    qualifications: 'x'.repeat(25),
    experience: 'y'.repeat(25),
    motivation: 'z'.repeat(25),
    specialty: 'Web development',
    yearsExperience: 4,
  };

  const prisma = {
    instructorApplication: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const service = new InstructorApplicationsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('submit', () => {
    it('allows a student to submit a valid application', async () => {
      prisma.instructorApplication.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      prisma.instructorApplication.create.mockResolvedValue({
        id: 'app-1',
        userId: student.id,
        ...applicationInput,
        status: InstructorApplicationStatus.PENDING,
        reviewedById: null,
        reviewedAt: null,
        reviewNotes: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      });

      const result = await service.submit(student as never, {
        ...applicationInput,
      });

      expect(result.status).toBe(InstructorApplicationStatus.PENDING);
      expect(prisma.instructorApplication.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: student.id,
          status: InstructorApplicationStatus.PENDING,
        }),
      });
    });

    it('rejects instructors and admins', async () => {
      await expect(
        service.submit(instructor as never, applicationInput),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        service.submit(admin as never, applicationInput),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a second pending application', async () => {
      prisma.instructorApplication.findFirst.mockResolvedValueOnce({
        id: 'pending',
        status: InstructorApplicationStatus.PENDING,
      });

      await expect(
        service.submit(student as never, applicationInput),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'PENDING_APPLICATION_EXISTS' }),
      });
    });

    it('allows a rejected student to submit again', async () => {
      prisma.instructorApplication.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      prisma.instructorApplication.create.mockResolvedValue({
        id: 'app-2',
        userId: student.id,
        ...applicationInput,
        status: InstructorApplicationStatus.PENDING,
        reviewedById: null,
        reviewedAt: null,
        reviewNotes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        service.submit(student as never, applicationInput),
      ).resolves.toMatchObject({ id: 'app-2' });
    });

    it('rejects submission after an approved application exists', async () => {
      prisma.instructorApplication.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'approved',
          status: InstructorApplicationStatus.APPROVED,
        });

      await expect(
        service.submit(student as never, applicationInput),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ALREADY_APPROVED_INSTRUCTOR',
        }),
      });
    });

    it('maps unique constraint races to pending conflict', async () => {
      prisma.instructorApplication.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      prisma.instructorApplication.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.submit(student as never, applicationInput),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('ignores client-supplied privileged fields by only persisting DTO content', async () => {
      prisma.instructorApplication.findFirst.mockResolvedValue(null);
      prisma.instructorApplication.create.mockResolvedValue({
        id: 'app-3',
        userId: student.id,
        ...applicationInput,
        status: InstructorApplicationStatus.PENDING,
        reviewedById: null,
        reviewedAt: null,
        reviewNotes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await service.submit(student as never, {
        ...applicationInput,
        status: InstructorApplicationStatus.APPROVED,
        reviewedById: 'evil',
        userId: 'other-user',
      } as never);

      expect(prisma.instructorApplication.create).toHaveBeenCalledWith({
        data: {
          userId: student.id,
          qualifications: applicationInput.qualifications,
          experience: applicationInput.experience,
          motivation: applicationInput.motivation,
          specialty: 'Web development',
          yearsExperience: 4,
          portfolioUrl: null,
          linkedInUrl: null,
          phone: null,
          status: InstructorApplicationStatus.PENDING,
        },
      });
    });
  });

  describe('review', () => {
    const pendingApp = {
      id: 'app-1',
      userId: 'student-1',
      status: InstructorApplicationStatus.PENDING,
      qualifications: 'q',
      experience: 'e',
      motivation: 'm',
      reviewedById: null,
      reviewedAt: null,
      reviewNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('forbids self-review on approve and reject', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue({
        ...pendingApp,
        userId: admin.id,
      });

      await expect(service.approve('app-1', admin as never)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SELF_REVIEW_FORBIDDEN' }),
      });
      await expect(
        service.reject('app-1', admin as never, { reviewNotes: 'no' }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'SELF_REVIEW_FORBIDDEN' }),
      });
    });

    it('approves atomically and elevates student to instructor', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue(pendingApp);
      prisma.user.findUnique.mockResolvedValue({ headline: 'Kept', bio: 'Kept bio' });
      prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => {
        prisma.instructorApplication.updateMany.mockResolvedValue({ count: 1 });
        prisma.user.updateMany.mockResolvedValue({ count: 1 });
        prisma.instructorApplication.findUniqueOrThrow.mockResolvedValue({
          ...pendingApp,
          status: InstructorApplicationStatus.APPROVED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
          applicant: {
            id: 'student-1',
            name: 'Sofia',
            email: 'sofia@example.com',
            role: UserRole.INSTRUCTOR,
          },
        });
        return cb(prisma);
      });

      const result = await service.approve('app-1', admin as never);
      expect(result.status).toBe(InstructorApplicationStatus.APPROVED);
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'student-1',
          role: UserRole.STUDENT,
          status: UserAccountStatus.ACTIVE,
        },
        data: { role: UserRole.INSTRUCTOR },
      });
    });

    it('copies specialty and an experience snippet when the instructor profile is empty', async () => {
      const experience = 'Taught practical workshops for working engineers.';
      prisma.instructorApplication.findUnique.mockResolvedValue({
        ...pendingApp,
        specialty: 'Data science',
        experience,
      });
      prisma.user.findUnique.mockResolvedValue({ headline: null, bio: '   ' });
      prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => {
        prisma.instructorApplication.updateMany.mockResolvedValue({ count: 1 });
        prisma.user.updateMany.mockResolvedValue({ count: 1 });
        prisma.instructorApplication.findUniqueOrThrow.mockResolvedValue({
          ...pendingApp,
          specialty: 'Data science',
          experience,
          status: InstructorApplicationStatus.APPROVED,
          reviewedById: admin.id,
          applicant: {
            id: 'student-1',
            name: 'Sofia',
            email: 'sofia@example.com',
            role: UserRole.INSTRUCTOR,
          },
        });
        return cb(prisma);
      });

      await service.approve('app-1', admin as never);

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'student-1',
          role: UserRole.STUDENT,
          status: UserAccountStatus.ACTIVE,
        },
        data: {
          role: UserRole.INSTRUCTOR,
          headline: 'Data science',
          bio: experience,
        },
      });
    });

    it('rejects without changing role', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue(pendingApp);
      prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => {
        prisma.instructorApplication.updateMany.mockResolvedValue({ count: 1 });
        prisma.instructorApplication.findUniqueOrThrow.mockResolvedValue({
          ...pendingApp,
          status: InstructorApplicationStatus.REJECTED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNotes: 'Need more experience',
          applicant: {
            id: 'student-1',
            name: 'Sofia',
            email: 'sofia@example.com',
            role: UserRole.STUDENT,
          },
        });
        return cb(prisma);
      });

      const result = await service.reject('app-1', admin as never, {
        reviewNotes: 'Need more experience',
      });
      expect(result.status).toBe(InstructorApplicationStatus.REJECTED);
      expect(result.applicant?.role).toBe(UserRole.STUDENT);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('conflicts when application is already reviewed', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue({
        ...pendingApp,
        status: InstructorApplicationStatus.APPROVED,
      });

      await expect(service.approve('app-1', admin as never)).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'APPLICATION_ALREADY_REVIEWED',
        }),
      });
    });

    it('conflicts on concurrent review when updateMany claims zero rows', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue(pendingApp);
      prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => {
        prisma.instructorApplication.updateMany.mockResolvedValue({ count: 0 });
        return cb(prisma);
      });

      await expect(service.approve('app-1', admin as never)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('returns not found for missing applications', async () => {
      prisma.instructorApplication.findUnique.mockResolvedValue(null);
      await expect(service.getForAdmin('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
