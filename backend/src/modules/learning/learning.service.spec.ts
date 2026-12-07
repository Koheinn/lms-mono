import { NotFoundException } from '@nestjs/common';
import { EnrollmentStatus, UserRole } from '@prisma/client';
import { LearningService } from './learning.service';

describe('LearningService', () => {
  const student = { id: 'student-1', role: UserRole.STUDENT, status: 'ACTIVE' };
  const now = new Date('2026-01-01T00:00:00.000Z');
  const enrollment = {
    id: 'enr-1',
    studentId: student.id,
    courseId: 'course-1',
    status: EnrollmentStatus.ACTIVE,
    enrolledAt: now,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const prisma = {
    enrollment: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    course: { findUnique: jest.fn() },
    courseLesson: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    lessonProgress: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new LearningService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) =>
      fn(prisma),
    );
    prisma.course.findUnique.mockResolvedValue({
      id: 'course-1',
      title: 'Intro',
      slug: 'intro',
      thumbnailUrl: null,
    });
    prisma.courseLesson.findMany.mockResolvedValue([
      {
        id: 'lesson-1',
        sectionId: 'section-1',
        title: 'Start',
        position: 1,
        section: { title: 'Basics', position: 1 },
      },
    ]);
    prisma.lessonProgress.findMany.mockResolvedValue([]);
  });

  it('marks the course complete when every lesson is done', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(enrollment);
    prisma.courseLesson.findFirst.mockResolvedValue({ id: 'lesson-1' });
    prisma.lessonProgress.findUnique.mockResolvedValue(null);
    prisma.lessonProgress.create.mockResolvedValue({ id: 'prog-1' });
    prisma.courseLesson.count.mockResolvedValue(1);
    prisma.lessonProgress.count.mockResolvedValue(1);
    prisma.enrollment.updateMany.mockResolvedValue({ count: 1 });

    await service.completeLesson(student as never, 'course-1', 'lesson-1');

    expect(prisma.lessonProgress.create).toHaveBeenCalled();
    expect(prisma.enrollment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'enr-1', status: EnrollmentStatus.ACTIVE },
        data: expect.objectContaining({ status: EnrollmentStatus.COMPLETED }),
      }),
    );
  });

  it('does not rewrite a lesson that is already complete', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(enrollment);
    prisma.courseLesson.findFirst.mockResolvedValue({ id: 'lesson-1' });
    prisma.lessonProgress.findUnique.mockResolvedValue({
      id: 'prog-1',
      isCompleted: true,
      completedAt: now,
    });
    prisma.courseLesson.count.mockResolvedValue(2);
    prisma.lessonProgress.count.mockResolvedValue(1);

    await service.completeLesson(student as never, 'course-1', 'lesson-1');

    expect(prisma.lessonProgress.update).not.toHaveBeenCalled();
    expect(prisma.lessonProgress.create).not.toHaveBeenCalled();
    expect(prisma.enrollment.updateMany).not.toHaveBeenCalled();
  });

  it('reopens a completed course when a lesson is cleared', async () => {
    prisma.enrollment.findUnique.mockResolvedValue({
      ...enrollment,
      status: EnrollmentStatus.COMPLETED,
      completedAt: now,
    });
    prisma.courseLesson.findFirst.mockResolvedValue({ id: 'lesson-1' });
    prisma.lessonProgress.findUnique.mockResolvedValue({ id: 'prog-1', isCompleted: true });
    prisma.lessonProgress.update.mockResolvedValue({});
    prisma.enrollment.updateMany.mockResolvedValue({ count: 1 });

    await service.uncompleteLesson(student as never, 'course-1', 'lesson-1');

    expect(prisma.lessonProgress.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isCompleted: false, completedAt: null }),
      }),
    );
    expect(prisma.enrollment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: EnrollmentStatus.ACTIVE, completedAt: null }),
      }),
    );
  });

  it('is a no-op when clearing a lesson that is not complete', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(enrollment);
    prisma.courseLesson.findFirst.mockResolvedValue({ id: 'lesson-1' });
    prisma.lessonProgress.findUnique.mockResolvedValue(null);

    await service.uncompleteLesson(student as never, 'course-1', 'lesson-1');

    expect(prisma.lessonProgress.update).not.toHaveBeenCalled();
    expect(prisma.enrollment.updateMany).not.toHaveBeenCalled();
  });

  it('rejects progress updates for a missing enrollment', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(null);

    await expect(
      service.completeLesson(student as never, 'course-1', 'lesson-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a lesson that is not in the course', async () => {
    prisma.enrollment.findUnique.mockResolvedValue(enrollment);
    prisma.courseLesson.findFirst.mockResolvedValue(null);

    await expect(
      service.completeLesson(student as never, 'course-1', 'lesson-x'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LESSON_NOT_IN_COURSE' }),
    });
  });
});
