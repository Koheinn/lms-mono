import { PaymentRequestStatus, UserRole } from '@prisma/client';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  const admin = { id: 'admin-1', role: UserRole.ADMIN, status: 'ACTIVE' };
  const now = new Date('2026-06-01T00:00:00.000Z');
  const pending = {
    id: 'pay-1',
    studentId: 'student-1',
    courseId: 'course-1',
    amount: { toString: () => '25' },
    screenshotUrl: 'https://cdn.localhost/shot.png',
    transactionNote: null,
    status: PaymentRequestStatus.PENDING,
    reviewedById: null,
    reviewedAt: null,
    reviewNotes: null,
    createdAt: now,
    updatedAt: now,
  };

  const prisma = {
    paymentRequest: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
    },
    enrollment: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const audit = { record: jest.fn(), recordInTx: jest.fn() };
  const service = new PaymentsService(prisma as never, audit as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prisma) => Promise<unknown>)(prisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  it('approves a pending payment and creates an enrollment assigned by the admin', async () => {
    prisma.paymentRequest.findUnique.mockResolvedValue(pending);
    prisma.paymentRequest.updateMany.mockResolvedValue({ count: 1 });
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.enrollment.create.mockResolvedValue({
      id: 'enr-1',
      studentId: pending.studentId,
      courseId: pending.courseId,
    });
    prisma.paymentRequest.findUniqueOrThrow.mockResolvedValue({
      ...pending,
      status: PaymentRequestStatus.APPROVED,
      reviewedById: admin.id,
      reviewedAt: now,
      student: { id: 'student-1', name: 'Sam', email: 'sam@localhost' },
      course: { id: 'course-1', title: 'Paid', slug: 'paid' },
      enrollment: { id: 'enr-1' },
    });

    const result = await service.approve(admin as never, 'pay-1');

    expect(result.status).toBe(PaymentRequestStatus.APPROVED);
    expect(result.enrollmentId).toBe('enr-1');
    expect(prisma.enrollment.create).toHaveBeenCalledWith({
      data: {
        studentId: 'student-1',
        courseId: 'course-1',
        status: 'ACTIVE',
        assignedById: admin.id,
        paymentRequestId: 'pay-1',
      },
    });
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        action: 'payment.approve',
        entityType: 'PaymentRequest',
        entityId: 'pay-1',
        metadata: expect.objectContaining({ enrollmentId: 'enr-1' }),
      }),
    );
  });
});
