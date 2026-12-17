import { ConflictException, ForbiddenException } from '@nestjs/common';
import { CourseStatus, EnrollmentStatus, UserRole } from '@prisma/client';
import { EnrollmentsService } from './enrollments.service';

describe('EnrollmentsService', () => {
  const student = {
    id: 'student-1',
    role: UserRole.STUDENT,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
  };
  const instructor = { id: 'instructor-1', role: UserRole.INSTRUCTOR, status: 'ACTIVE' };
  const now = new Date('2026-01-01T00:00:00.000Z');

  const prisma = {
    course: { findUnique: jest.fn() },
    enrollment: { findUnique: jest.fn(), create: jest.fn() },
  };
  const service = new EnrollmentsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('enrolls a student in a published course', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1', status: CourseStatus.PUBLISHED });
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.enrollment.create.mockResolvedValue({
      id: 'enr-1',
      studentId: student.id,
      courseId: 'course-1',
      status: EnrollmentStatus.ACTIVE,
      enrolledAt: now,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      course: { id: 'course-1', title: 'Intro', slug: 'intro' },
    });

    const result = await service.enroll(student as never, 'course-1');

    expect(result.status).toBe(EnrollmentStatus.ACTIVE);
    expect(result).not.toHaveProperty('passwordHash');
    expect(prisma.enrollment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ studentId: student.id, courseId: 'course-1' }),
      }),
    );
  });

  it('rejects instructors', async () => {
    await expect(service.enroll(instructor as never, 'course-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.course.findUnique).not.toHaveBeenCalled();
  });

  it('rejects unpublished courses', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1', status: CourseStatus.DRAFT });

    await expect(service.enroll(student as never, 'course-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'COURSE_NOT_PUBLISHED' }),
    });
  });

  it('blocks self-enroll when the course has a price', async () => {
    prisma.course.findUnique.mockResolvedValue({
      id: 'course-1',
      status: CourseStatus.PUBLISHED,
      price: 25,
    });
    prisma.enrollment.findUnique.mockResolvedValue(null);

    await expect(service.enroll(student as never, 'course-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PAYMENT_REQUIRED' }),
    });
    expect(prisma.enrollment.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate enrollment', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1', status: CourseStatus.PUBLISHED });
    prisma.enrollment.findUnique.mockResolvedValue({ id: 'enr-1' });

    await expect(service.enroll(student as never, 'course-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.enrollment.create).not.toHaveBeenCalled();
  });
});
