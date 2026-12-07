import { Injectable } from '@nestjs/common';
import {
  CourseStatus,
  EnrollmentStatus,
  InstructorApplicationStatus,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AdminDashboardDto, EnrollmentStatsDto } from './dto/dashboard.dto';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(): Promise<AdminDashboardDto> {
    const [
      usersByRole,
      usersByStatus,
      coursesByStatus,
      enrollmentsByStatus,
      categoriesTotal,
      categoriesActive,
      pendingInstructorApplications,
    ] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.course.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.enrollment.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.courseCategory.count(),
      this.prisma.courseCategory.count({ where: { isActive: true } }),
      this.prisma.instructorApplication.count({
        where: { status: InstructorApplicationStatus.PENDING },
      }),
    ]);

    const roleCount = (role: UserRole) =>
      usersByRole.find((row) => row.role === role)?._count._all ?? 0;
    const userStatusCount = (status: UserAccountStatus) =>
      usersByStatus.find((row) => row.status === status)?._count._all ?? 0;
    const courseCount = (status: CourseStatus) =>
      coursesByStatus.find((row) => row.status === status)?._count._all ?? 0;
    const enrollmentCount = (status: EnrollmentStatus) =>
      enrollmentsByStatus.find((row) => row.status === status)?._count._all ?? 0;

    const students = roleCount(UserRole.STUDENT);
    const instructors = roleCount(UserRole.INSTRUCTOR);
    const admins = roleCount(UserRole.ADMIN);
    const activeEnrollments = enrollmentCount(EnrollmentStatus.ACTIVE);
    const completedEnrollments = enrollmentCount(EnrollmentStatus.COMPLETED);
    const cancelledEnrollments = enrollmentCount(EnrollmentStatus.CANCELLED);

    return {
      users: {
        total: students + instructors + admins,
        active: userStatusCount(UserAccountStatus.ACTIVE),
        suspended: userStatusCount(UserAccountStatus.SUSPENDED),
        admins,
        instructors,
        students,
      },
      courses: {
        total:
          courseCount(CourseStatus.DRAFT) +
          courseCount(CourseStatus.PENDING_REVIEW) +
          courseCount(CourseStatus.PUBLISHED) +
          courseCount(CourseStatus.REJECTED) +
          courseCount(CourseStatus.ARCHIVED),
        draft: courseCount(CourseStatus.DRAFT),
        pendingReview: courseCount(CourseStatus.PENDING_REVIEW),
        published: courseCount(CourseStatus.PUBLISHED),
        rejected: courseCount(CourseStatus.REJECTED),
        archived: courseCount(CourseStatus.ARCHIVED),
      },
      enrollments: {
        total: activeEnrollments + completedEnrollments + cancelledEnrollments,
        active: activeEnrollments,
        completed: completedEnrollments,
        cancelled: cancelledEnrollments,
      },
      categories: {
        total: categoriesTotal,
        active: categoriesActive,
      },
      pendingInstructorApplications,
    };
  }

  async enrollmentStats(): Promise<EnrollmentStatsDto> {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [byStatus, last30Days, grouped] = await Promise.all([
      this.prisma.enrollment.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.enrollment.count({ where: { enrolledAt: { gte: since } } }),
      this.prisma.enrollment.groupBy({
        by: ['courseId'],
        _count: { _all: true },
      }),
    ]);

    const count = (status: EnrollmentStatus) =>
      byStatus.find((row) => row.status === status)?._count._all ?? 0;

    const top = [...grouped]
      .sort((left, right) => right._count._all - left._count._all)
      .slice(0, 5);

    const courses = top.length
      ? await this.prisma.course.findMany({
          where: { id: { in: top.map((row) => row.courseId) } },
          select: { id: true, title: true },
        })
      : [];
    const titles = new Map(courses.map((course) => [course.id, course.title]));

    const active = count(EnrollmentStatus.ACTIVE);
    const completed = count(EnrollmentStatus.COMPLETED);
    const cancelled = count(EnrollmentStatus.CANCELLED);

    return {
      total: active + completed + cancelled,
      active,
      completed,
      cancelled,
      last30Days,
      topCourses: top.map((row) => ({
        courseId: row.courseId,
        title: titles.get(row.courseId) ?? 'Course',
        enrollments: row._count._all,
      })),
    };
  }
}
