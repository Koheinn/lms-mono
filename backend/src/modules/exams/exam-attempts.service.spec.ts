import { ForbiddenException } from '@nestjs/common';
import { ExamAttemptStatus, ExamProctorEventType, UserRole } from '@prisma/client';
import { ExamAttemptsService } from './exam-attempts.service';

describe('ExamAttemptsService', () => {
  const student = { id: 'student-1', role: UserRole.STUDENT, status: 'ACTIVE' };
  const prisma = {
    exam: { findUnique: jest.fn() },
    enrollment: { findUnique: jest.fn() },
    examAttempt: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    examProctorEvent: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new ExamAttemptsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prisma) => Promise<unknown>)(prisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  it('requires an active enrollment before an attempt can start', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      isPublished: true,
      opensAt: null,
      closesAt: null,
      questions: [{ id: 'q1' }],
      durationMinutes: 30,
      maxAttempts: 1,
      shuffleQuestions: false,
    });
    prisma.enrollment.findUnique.mockResolvedValue(null);

    await expect(service.start(student as never, 'exam-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.start(student as never, 'exam-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'NOT_ENROLLED' }),
    });
    expect(prisma.examAttempt.create).not.toHaveBeenCalled();
  });

  it('invalidates an attempt when focus losses exceed the maximum', async () => {
    prisma.examAttempt.findUnique.mockResolvedValue({
      id: 'att-1',
      studentId: student.id,
      status: ExamAttemptStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 60_000),
      exam: { maxFocusLosses: 1 },
    });
    prisma.examAttempt.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    prisma.examProctorEvent.create.mockResolvedValue({ id: 'event-1' });
    prisma.examAttempt.findUniqueOrThrow.mockResolvedValue({
      id: 'att-1',
      status: ExamAttemptStatus.IN_PROGRESS,
      focusLossCount: 2,
      tabSwitchCount: 0,
      fullscreenExitCount: 0,
    });

    const result = await service.recordProctorEvent(student as never, 'att-1', {
      type: ExamProctorEventType.FOCUS_LOSS,
    });

    expect(result.invalidated).toBe(true);
    expect(result.status).toBe(ExamAttemptStatus.INVALIDATED);
    expect(result.focusLossCount).toBe(2);
    expect(prisma.examAttempt.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'att-1', status: ExamAttemptStatus.IN_PROGRESS },
      data: { status: ExamAttemptStatus.INVALIDATED },
    });
  });
});
