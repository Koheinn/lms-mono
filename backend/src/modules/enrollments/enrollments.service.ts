import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  EnrollmentStatus,
  UserAccountStatus,
  UserRole,
  type Prisma,
  type User,
} from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import { isUniqueViolation } from '../../common/utils/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { toEnrollmentDto, type EnrollmentDto } from './dto/enrollment.dto';
import type { ListEnrollmentsQueryDto } from './dto/list-enrollments.query.dto';

export function isPaidPrice(price: unknown): boolean {
  if (price == null) return false;
  const numeric =
    typeof price === 'number'
      ? price
      : typeof price === 'string'
        ? Number(price)
        : Number(String(price));
  return Number.isFinite(numeric) && numeric > 0;
}

const enrollmentInclude = {
  student: { select: { id: true, name: true, email: true } },
  course: { select: { id: true, title: true, slug: true, instructorId: true } },
} satisfies Prisma.EnrollmentInclude;

@Injectable()
export class EnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async enroll(user: User, courseId: string): Promise<EnrollmentDto> {
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException({
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Only students can enroll in courses',
      });
    }
    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to enroll',
      });
    }

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, status: true, price: true },
    });
    if (!course) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }
    if (course.status !== CourseStatus.PUBLISHED) {
      throw new ConflictException({
        code: 'COURSE_NOT_PUBLISHED',
        message: 'Only published courses can be enrolled in',
      });
    }

    const existing = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: user.id, courseId } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'ALREADY_ENROLLED',
        message: 'You are already enrolled in this course',
      });
    }

    if (isPaidPrice(course.price)) {
      throw new ConflictException({
        code: 'PAYMENT_REQUIRED',
        message: 'This course requires an approved KPay payment before enrollment',
      });
    }

    try {
      const created = await this.prisma.enrollment.create({
        data: {
          studentId: user.id,
          courseId,
          status: EnrollmentStatus.ACTIVE,
        },
        include: {
          course: { select: { id: true, title: true, slug: true } },
        },
      });
      return toEnrollmentDto(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'ALREADY_ENROLLED',
          message: 'You are already enrolled in this course',
        });
      }
      throw error;
    }
  }

  async listMine(
    user: User,
    query: ListEnrollmentsQueryDto,
  ): Promise<PaginatedResult<EnrollmentDto>> {
    return this.list(
      {
        studentId: user.id,
        ...(query.status ? { status: query.status } : {}),
      },
      query,
      false,
    );
  }

  async getOne(user: User, enrollmentId: string): Promise<EnrollmentDto> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: enrollmentInclude,
    });
    if (!enrollment || !this.canRead(user, enrollment)) {
      throw new NotFoundException({
        code: 'ENROLLMENT_NOT_FOUND',
        message: 'Enrollment not found',
      });
    }

    return toEnrollmentDto({
      ...enrollment,
      student: this.studentView(user, enrollment),
      course: {
        id: enrollment.course.id,
        title: enrollment.course.title,
        slug: enrollment.course.slug,
      },
    });
  }

  async listForInstructor(
    user: User,
    courseId: string,
    query: ListEnrollmentsQueryDto,
  ): Promise<PaginatedResult<EnrollmentDto>> {
    if (user.role !== UserRole.INSTRUCTOR) {
      throw new ForbiddenException({
        code: 'INSTRUCTOR_ROLE_REQUIRED',
        message: 'Only instructors can view course enrollments',
      });
    }

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true },
    });
    if (!course || course.instructorId !== user.id) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }

    return this.list(
      {
        courseId,
        ...(query.status ? { status: query.status } : {}),
      },
      query,
      true,
    );
  }

  private async list(
    where: Prisma.EnrollmentWhereInput,
    query: ListEnrollmentsQueryDto,
    includeStudent: boolean,
  ): Promise<PaginatedResult<EnrollmentDto>> {
    const { skip, take, page, pageSize } = paginationArgs(query.page, query.pageSize);
    const order = query.order === 'asc' ? 'asc' : 'desc';

    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.enrollment.count({ where }),
      this.prisma.enrollment.findMany({
        where,
        include: {
          course: { select: { id: true, title: true, slug: true } },
          student: { select: { id: true, name: true, email: true } },
        },
        orderBy: { enrolledAt: order },
        skip,
        take,
      }),
    ]);

    return {
      data: rows.map((row) =>
        toEnrollmentDto({
          ...row,
          student: {
            id: row.student.id,
            name: row.student.name,
            ...(includeStudent ? { email: row.student.email } : {}),
          },
        }),
      ),
      meta: paginateMeta(totalItems, page, pageSize),
    };
  }

  private canRead(
    user: User,
    enrollment: {
      studentId: string;
      course: { instructorId: string };
    },
  ): boolean {
    return (
      user.role === UserRole.ADMIN ||
      enrollment.studentId === user.id ||
      enrollment.course.instructorId === user.id
    );
  }

  private studentView(
    user: User,
    enrollment: {
      studentId: string;
      student: { id: string; name: string; email: string };
      course: { instructorId: string };
    },
  ): { id: string; name: string; email?: string } {
    const shareEmail =
      user.role === UserRole.ADMIN || enrollment.course.instructorId === user.id;
    return {
      id: enrollment.student.id,
      name: enrollment.student.name,
      ...(shareEmail ? { email: enrollment.student.email } : {}),
    };
  }
}
