import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  EnrollmentStatus,
  PaymentRequestStatus,
  UserAccountStatus,
  UserRole,
  type Prisma,
  type User,
} from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import { isUniqueViolation } from '../../common/utils/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { isPaidPrice } from '../enrollments/enrollments.service';
import { toEnrollmentDto, type EnrollmentDto } from '../enrollments/dto/enrollment.dto';
import type { AssignEnrollmentDto } from './dto/assign-enrollment.dto';
import type { CreatePaymentRequestDto } from './dto/create-payment-request.dto';
import type { ListPaymentRequestsQueryDto } from './dto/list-payment-requests.query.dto';
import {
  toPaymentRequestDto,
  type PaymentRequestDto,
} from './dto/payment-request.dto';
import type { RejectPaymentRequestDto } from './dto/reject-payment-request.dto';

const paymentInclude = {
  student: { select: { id: true, name: true, email: true } },
  course: { select: { id: true, title: true, slug: true } },
  enrollment: { select: { id: true } },
} satisfies Prisma.PaymentRequestInclude;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(user: User, dto: CreatePaymentRequestDto): Promise<PaymentRequestDto> {
    this.assertStudent(user);
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
      select: { id: true, status: true, price: true },
    });
    if (!course || course.status !== CourseStatus.PUBLISHED) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Published course not found',
      });
    }
    if (!isPaidPrice(course.price)) {
      throw new ConflictException({
        code: 'PAYMENT_NOT_REQUIRED',
        message: 'This course is free. Enroll directly instead of submitting a payment.',
      });
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: user.id, courseId: course.id } },
      select: { id: true, status: true },
    });
    if (enrollment && enrollment.status !== EnrollmentStatus.CANCELLED) {
      throw new ConflictException({
        code: 'ALREADY_ENROLLED',
        message: 'You are already enrolled in this course',
      });
    }

    const pending = await this.prisma.paymentRequest.findFirst({
      where: {
        studentId: user.id,
        courseId: course.id,
        status: PaymentRequestStatus.PENDING,
      },
      select: { id: true },
    });
    if (pending) {
      throw new ConflictException({
        code: 'PENDING_PAYMENT_EXISTS',
        message: 'You already have a pending payment request for this course',
      });
    }

    const created = await this.prisma.paymentRequest.create({
      data: {
        studentId: user.id,
        courseId: course.id,
        amount: course.price,
        screenshotUrl: dto.screenshotUrl.trim(),
        transactionNote: dto.transactionNote?.trim() || null,
        status: PaymentRequestStatus.PENDING,
      },
      include: paymentInclude,
    });

    return toPaymentRequestDto(created);
  }

  async listMine(user: User): Promise<PaymentRequestDto[]> {
    const rows = await this.prisma.paymentRequest.findMany({
      where: { studentId: user.id },
      include: paymentInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => toPaymentRequestDto(row));
  }

  async listForAdmin(
    query: ListPaymentRequestsQueryDto,
  ): Promise<PaginatedResult<PaymentRequestDto>> {
    const { skip, take, page, pageSize } = paginationArgs(query.page, query.pageSize);
    const where: Prisma.PaymentRequestWhereInput = query.status ? { status: query.status } : {};
    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.paymentRequest.count({ where }),
      this.prisma.paymentRequest.findMany({
        where,
        include: paymentInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
    ]);
    return {
      data: rows.map((row) => toPaymentRequestDto(row)),
      meta: paginateMeta(totalItems, page, pageSize),
    };
  }

  async approve(reviewer: User, id: string): Promise<PaymentRequestDto> {
    this.assertAdmin(reviewer);
    const existing = await this.prisma.paymentRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PAYMENT_REQUEST_NOT_FOUND',
        message: 'Payment request not found',
      });
    }
    if (existing.status !== PaymentRequestStatus.PENDING) {
      throw new ConflictException({
        code: 'PAYMENT_ALREADY_REVIEWED',
        message: 'This payment request has already been reviewed',
      });
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.paymentRequest.updateMany({
          where: { id, status: PaymentRequestStatus.PENDING },
          data: {
            status: PaymentRequestStatus.APPROVED,
            reviewedById: reviewer.id,
            reviewedAt: new Date(),
            reviewNotes: null,
          },
        });
        if (claimed.count !== 1) {
          throw new ConflictException({
            code: 'PAYMENT_ALREADY_REVIEWED',
            message: 'This payment request has already been reviewed',
          });
        }

        const duplicate = await tx.enrollment.findUnique({
          where: {
            studentId_courseId: {
              studentId: existing.studentId,
              courseId: existing.courseId,
            },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException({
            code: 'ALREADY_ENROLLED',
            message: 'Student is already enrolled in this course',
          });
        }

        const enrollment = await tx.enrollment.create({
          data: {
            studentId: existing.studentId,
            courseId: existing.courseId,
            status: EnrollmentStatus.ACTIVE,
            assignedById: reviewer.id,
            paymentRequestId: existing.id,
          },
        });

        await this.audit.recordInTx(tx, {
          actorId: reviewer.id,
          action: 'payment.approve',
          entityType: 'PaymentRequest',
          entityId: existing.id,
          metadata: {
            enrollmentId: enrollment.id,
            courseId: existing.courseId,
            studentId: existing.studentId,
          },
        });

        return tx.paymentRequest.findUniqueOrThrow({
          where: { id },
          include: paymentInclude,
        });
      });
      return toPaymentRequestDto(updated);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'ALREADY_ENROLLED',
          message: 'Student is already enrolled in this course',
        });
      }
      throw error;
    }
  }

  async reject(
    reviewer: User,
    id: string,
    dto: RejectPaymentRequestDto,
  ): Promise<PaymentRequestDto> {
    this.assertAdmin(reviewer);
    const existing = await this.prisma.paymentRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PAYMENT_REQUEST_NOT_FOUND',
        message: 'Payment request not found',
      });
    }
    if (existing.status !== PaymentRequestStatus.PENDING) {
      throw new ConflictException({
        code: 'PAYMENT_ALREADY_REVIEWED',
        message: 'This payment request has already been reviewed',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.paymentRequest.updateMany({
        where: { id, status: PaymentRequestStatus.PENDING },
        data: {
          status: PaymentRequestStatus.REJECTED,
          reviewedById: reviewer.id,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes?.trim() || null,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'PAYMENT_ALREADY_REVIEWED',
          message: 'This payment request has already been reviewed',
        });
      }
      await this.audit.recordInTx(tx, {
        actorId: reviewer.id,
        action: 'payment.reject',
        entityType: 'PaymentRequest',
        entityId: id,
        metadata: { courseId: existing.courseId, studentId: existing.studentId },
      });
      return tx.paymentRequest.findUniqueOrThrow({
        where: { id },
        include: paymentInclude,
      });
    });

    return toPaymentRequestDto(updated);
  }

  async assignEnrollment(actor: User, dto: AssignEnrollmentDto): Promise<EnrollmentDto> {
    this.assertAdmin(actor);
    if (!dto.studentId && !dto.studentEmail) {
      throw new BadRequestException({
        code: 'STUDENT_REQUIRED',
        message: 'Provide studentId or studentEmail',
      });
    }

    const student = dto.studentId
      ? await this.prisma.user.findUnique({ where: { id: dto.studentId } })
      : await this.prisma.user.findUnique({
          where: { email: dto.studentEmail!.trim().toLowerCase() },
        });
    if (!student) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Student not found',
      });
    }
    if (dto.studentId && dto.studentEmail && student.email.toLowerCase() !== dto.studentEmail.trim().toLowerCase()) {
      throw new BadRequestException({
        code: 'STUDENT_MISMATCH',
        message: 'studentId and studentEmail do not refer to the same account',
      });
    }
    if (student.role !== UserRole.STUDENT) {
      throw new ConflictException({
        code: 'NOT_A_STUDENT',
        message: 'Enrollment can only be assigned to a student account',
      });
    }
    if (student.status !== UserAccountStatus.ACTIVE) {
      throw new ConflictException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Suspended accounts cannot be enrolled',
      });
    }

    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
      select: { id: true, status: true },
    });
    if (!course || course.status === CourseStatus.ARCHIVED) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }

    const existing = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: student.id, courseId: course.id } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'ALREADY_ENROLLED',
        message: 'Student is already enrolled in this course',
      });
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const enrollment = await tx.enrollment.create({
          data: {
            studentId: student.id,
            courseId: course.id,
            status: EnrollmentStatus.ACTIVE,
            assignedById: actor.id,
          },
          include: {
            course: { select: { id: true, title: true, slug: true } },
            student: { select: { id: true, name: true, email: true } },
          },
        });
        await this.audit.recordInTx(tx, {
          actorId: actor.id,
          action: 'enrollment.assign',
          entityType: 'Enrollment',
          entityId: enrollment.id,
          metadata: { courseId: course.id, studentId: student.id },
        });
        return enrollment;
      });
      return toEnrollmentDto(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'ALREADY_ENROLLED',
          message: 'Student is already enrolled in this course',
        });
      }
      throw error;
    }
  }

  private assertStudent(user: User): void {
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException({
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Only students can submit payment requests',
      });
    }
    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to submit payments',
      });
    }
  }

  private assertAdmin(user: User): void {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this resource',
      });
    }
  }
}
